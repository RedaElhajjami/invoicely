"""Déploiements Vercel et Render : le dernier déploiement de chaque projet, et un email
quand un build échoue.

Chaque utilisateur colle un token personnel (Vercel : Account Settings > Tokens ;
Render : Account Settings > API Keys). Le token est vérifié auprès du service, puis
stocké chiffré (même clé Fernet que le token GitHub).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Literal
from uuid import UUID

import httpx
from fastapi import Depends
from supabase import Client

from app.config import settings
from app.db import get_admin_db, get_db
from app.services.emails import Email, EmailSender
from app.services.pdf import _env

Row = dict[str, Any]
Provider = Literal["vercel", "render"]
Status = Literal["ready", "building", "failed", "canceled"]

VERCEL_API = "https://api.vercel.com"
RENDER_API = "https://api.render.com/v1"
MAX_RENDER_SERVICES = 50
ALERT_WINDOW = timedelta(hours=24)  # un échec plus ancien n'envoie plus d'email


class DeployError(Exception):
    """Le service a répondu une erreur (ou ne répond pas)."""


class DeployAuthError(DeployError):
    """Token refusé : révoqué, expiré ou mal copié."""


@dataclass(frozen=True)
class Deploy:
    provider: Provider
    id: str
    project: str
    status: Status
    created_at: datetime
    url: str | None  # adresse du site
    logs_url: str | None  # page du déploiement (logs du build)
    branch: str | None = None
    commit_sha: str | None = None
    commit_message: str | None = None
    production: bool = True


# ---------- Statuts ----------

VERCEL_STATUS: dict[str, Status] = {
    "READY": "ready",
    "ERROR": "failed",
    "CANCELED": "canceled",
    "DELETED": "canceled",
    "BUILDING": "building",
    "INITIALIZING": "building",
    "QUEUED": "building",
    "BLOCKED": "failed",
}

RENDER_STATUS: dict[str, Status] = {
    "live": "ready",
    "deactivated": "ready",  # remplacé par un déploiement plus récent : il avait réussi
    "build_failed": "failed",
    "update_failed": "failed",
    "pre_deploy_failed": "failed",
    "canceled": "canceled",
}


def _ms(value: Any) -> datetime:
    return datetime.fromtimestamp(int(value) / 1000, UTC)


def _iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


# ---------- Clients HTTP ----------


class ProviderApi:
    def __init__(self, http: httpx.Client | None = None) -> None:
        self.http = http or httpx.Client(timeout=15)

    def _get(self, url: str, token: str, params: dict[str, Any] | None = None) -> Any:
        try:
            res = self.http.get(
                url,
                params=params,
                headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
            )
        except httpx.HTTPError as exc:
            raise DeployError("Le service ne répond pas") from exc
        if res.status_code in (401, 403):
            raise DeployAuthError("Token refusé")
        if res.status_code >= 400:
            raise DeployError(f"Erreur du service ({res.status_code})")
        return res.json()

    # ----- Vercel -----

    def vercel_account(self, token: str, team_id: str | None) -> str:
        if team_id:
            team = self._get(f"{VERCEL_API}/v2/teams/{team_id}", token)
            return str(team.get("name") or team.get("slug") or team_id)
        user = self._get(f"{VERCEL_API}/v2/user", token).get("user") or {}
        return str(user.get("username") or user.get("name") or user.get("email") or "Vercel")

    def vercel_deploys(self, token: str, team_id: str | None) -> list[Row]:
        params: dict[str, Any] = {"limit": 100}
        if team_id:
            params["teamId"] = team_id
        return self._get(f"{VERCEL_API}/v7/deployments", token, params).get("deployments", [])

    # ----- Render -----

    def render_account(self, token: str) -> str:
        owners = self._get(f"{RENDER_API}/owners", token, {"limit": 1})
        owner = (owners[0] if owners else {}).get("owner") or {}
        return str(owner.get("name") or owner.get("email") or "Render")

    def render_services(self, token: str) -> list[Row]:
        items = self._get(f"{RENDER_API}/services", token, {"limit": MAX_RENDER_SERVICES})
        return [i["service"] for i in items if "service" in i]

    def render_last_deploy(self, token: str, service_id: str) -> Row | None:
        items = self._get(f"{RENDER_API}/services/{service_id}/deploys", token, {"limit": 1})
        return items[0].get("deploy") if items else None


def get_provider_api() -> ProviderApi:
    return ProviderApi()


# ---------- Conversion en Deploy ----------


def vercel_to_deploy(item: Row, team_slug: str | None = None) -> Deploy:
    meta = item.get("meta") or {}
    state = str(item.get("readyState") or item.get("state") or "")
    url = item.get("url")
    return Deploy(
        provider="vercel",
        id=str(item.get("uid") or item.get("id")),
        project=str(item.get("name") or "?"),
        status=VERCEL_STATUS.get(state, "building"),
        created_at=_ms(item.get("created") or item.get("createdAt") or 0),
        url=f"https://{url}" if url else None,
        logs_url=item.get("inspectorUrl"),
        branch=meta.get("githubCommitRef") or meta.get("gitlabCommitRef"),
        commit_sha=meta.get("githubCommitSha") or meta.get("gitlabCommitSha"),
        commit_message=(meta.get("githubCommitMessage") or meta.get("gitlabCommitMessage") or "")
        .split("\n")[0]
        .strip()
        or None,
        production=item.get("target") == "production",
    )


def latest_per_project(deploys: list[Deploy]) -> list[Deploy]:
    """Le déploiement le plus récent de chaque projet (production d'abord, sinon le dernier)."""
    best: dict[str, Deploy] = {}
    for deploy in sorted(deploys, key=lambda d: d.created_at, reverse=True):
        current = best.get(deploy.project)
        if current is None or (deploy.production and not current.production):
            best[deploy.project] = deploy
    return list(best.values())


def render_to_deploy(service: Row, deploy: Row) -> Deploy:
    commit = deploy.get("commit") or {}
    details = service.get("serviceDetails") or {}
    dashboard = service.get("dashboardUrl")
    return Deploy(
        provider="render",
        id=str(deploy["id"]),
        project=str(service.get("name") or service.get("id")),
        status=RENDER_STATUS.get(str(deploy.get("status")), "building"),
        created_at=_iso(deploy.get("createdAt") or deploy.get("updatedAt")),
        url=details.get("url"),
        logs_url=f"{dashboard}/deploys/{deploy['id']}" if dashboard else None,
        branch=service.get("branch"),
        commit_sha=commit.get("id"),
        commit_message=(commit.get("message") or "").split("\n")[0].strip() or None,
    )


def fetch_deploys(
    api: ProviderApi, provider: Provider, token: str, team_id: str | None
) -> list[Deploy]:
    if provider == "vercel":
        return latest_per_project([vercel_to_deploy(d) for d in api.vercel_deploys(token, team_id)])
    deploys: list[Deploy] = []
    for service in api.render_services(token):
        if service.get("suspended") == "suspended":
            continue
        last = api.render_last_deploy(token, service["id"])
        if last:
            deploys.append(render_to_deploy(service, last))
    return deploys


ORDER: dict[Status, int] = {"failed": 0, "building": 1, "ready": 2, "canceled": 3}


def sort_deploys(deploys: list[Deploy]) -> list[Deploy]:
    """Les échecs d'abord, puis les builds en cours, puis le reste ; le plus récent en premier."""
    return sorted(deploys, key=lambda d: (ORDER[d.status], -d.created_at.timestamp()))


# ---------- Base de données ----------


class DeployConnectionRepository:
    """Connexions de l'utilisateur, avec SON token Supabase (RLS)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def list(self) -> list[Row]:
        return (
            self.db.table("deploy_connections")
            .select("provider, access_token, team_id, account_name, created_at")
            .execute()
            .data
        )

    def save(self, owner_id: UUID, provider: Provider, fields: Row) -> None:
        self.db.table("deploy_connections").upsert(
            {"owner_id": str(owner_id), "provider": provider, **fields}
        ).execute()

    def delete(self, owner_id: UUID, provider: Provider) -> None:
        self.db.table("deploy_connections").delete().eq("owner_id", str(owner_id)).eq(
            "provider", provider
        ).execute()


def get_deploy_repo(db: Client = Depends(get_db)) -> DeployConnectionRepository:
    return DeployConnectionRepository(db)


class DeployJobRepository:
    """Tâche planifiée : toutes les connexions de tous les utilisateurs (clé secrète)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def connections(self) -> list[Row]:
        return self.db.table("deploy_connections").select("*").execute().data

    def already_alerted(self, provider: str, deploy_ids: list[str]) -> set[str]:
        if not deploy_ids:
            return set()
        res = (
            self.db.table("deploy_alerts")
            .select("deploy_id")
            .eq("provider", provider)
            .in_("deploy_id", deploy_ids)
            .execute()
        )
        return {r["deploy_id"] for r in res.data}

    def mark_alerted(self, owner_id: str, provider: str, deploy_id: str) -> None:
        # upsert : si deux tâches tournent en même temps, pas de doublon
        self.db.table("deploy_alerts").upsert(
            {"owner_id": owner_id, "provider": provider, "deploy_id": deploy_id}
        ).execute()

    def owner_email(self, owner_id: str) -> str | None:
        res = self.db.auth.admin.get_user_by_id(owner_id)
        return res.user.email if res and res.user else None


def get_deploy_job_repo() -> DeployJobRepository:
    return DeployJobRepository(get_admin_db())


# ---------- Alerte par email ----------

PROVIDER_NAMES = {"vercel": "Vercel", "render": "Render"}


def build_deploy_email(to: str, deploy: Deploy) -> Email:
    html = _env.get_template("email_deploy.html").render(
        project=deploy.project,
        provider=PROVIDER_NAMES[deploy.provider],
        branch=deploy.branch,
        commit_sha=(deploy.commit_sha or "")[:7],
        commit_message=deploy.commit_message,
        logs_url=deploy.logs_url,
        link=f"{settings.frontend_url}/deploys",
    )
    return Email(
        to=to,
        subject=f"Échec du déploiement : {deploy.project} ({PROVIDER_NAMES[deploy.provider]})",
        html=html,
    )


def run_deploy_alerts(
    repo: DeployJobRepository,
    api: ProviderApi,
    sender: EmailSender,
    decrypt: Any,
    now: datetime | None = None,
) -> dict[str, int]:
    """Envoie un email pour chaque déploiement raté récent qui n'a pas encore été signalé."""
    now = now or datetime.now(UTC)
    stats = {"connections": 0, "failed": 0, "emails": 0, "errors": 0}
    for connection in repo.connections():
        stats["connections"] += 1
        provider = connection["provider"]
        try:
            token = decrypt(connection["access_token"])
            deploys = fetch_deploys(api, provider, token, connection.get("team_id"))
        except Exception as exc:  # un compte en erreur ne bloque pas les autres
            print(f"[deploys] {provider} {connection['owner_id']} : {exc}", flush=True)
            stats["errors"] += 1
            continue

        failed = [d for d in deploys if d.status == "failed" and now - d.created_at < ALERT_WINDOW]
        stats["failed"] += len(failed)
        done = repo.already_alerted(provider, [d.id for d in failed])
        for deploy in failed:
            if deploy.id in done:
                continue
            try:
                email = repo.owner_email(connection["owner_id"])
                if email:
                    sender.send(build_deploy_email(email, deploy))
                    stats["emails"] += 1
                repo.mark_alerted(connection["owner_id"], provider, deploy.id)
            except Exception as exc:
                print(f"[deploys] email non envoyé : {exc}", flush=True)
                stats["errors"] += 1
    return stats
