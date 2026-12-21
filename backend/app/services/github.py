"""Tout ce qui parle à GitHub : OAuth, chiffrement du token, lecture des commits et des PR."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Any
from urllib.parse import urlencode
from uuid import UUID

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends
from supabase import Client

from app.config import settings
from app.db import get_db
from app.services.timesheet import WorkCommit

Row = dict[str, Any]

GITHUB_WEB = "https://github.com"
GITHUB_API = "https://api.github.com"
# "repo" : lecture des dépôts privés aussi (GitHub ne propose pas de lecture seule en OAuth App)
OAUTH_SCOPE = "repo read:user"
STATE_TTL_SECONDS = 600
MAX_PULLS = 30
MAX_COMMIT_PAGES = 5
REPO_PATTERN = re.compile(r"^[\w.-]+/[\w.-]+$")
SQUASH_SUFFIX = re.compile(r"\(#(\d+)\)\s*$")


class GitHubError(Exception):
    """GitHub a répondu une erreur."""


class GitHubAuthError(GitHubError):
    """Le token n'est plus valide (révoqué par l'utilisateur sur GitHub, par exemple)."""


class GitHubNotFoundError(GitHubError):
    """Dépôt introuvable ou inaccessible avec ce token."""


# ---------- Chiffrement ----------


class TokenCrypto:
    """Chiffre le token GitHub avant de le stocker, et signe le paramètre `state` d'OAuth."""

    def __init__(self, key: str) -> None:
        self.fernet = Fernet(key.encode())

    def encrypt(self, token: str) -> str:
        return self.fernet.encrypt(token.encode()).decode()

    def decrypt(self, encrypted: str) -> str:
        return self.fernet.decrypt(encrypted.encode()).decode()

    def make_state(self, user_id: UUID) -> str:
        # Fernet contient la date de création : on peut refuser un state trop vieux
        return self.fernet.encrypt(str(user_id).encode()).decode()

    def check_state(self, state: str, user_id: UUID) -> bool:
        """Protège contre le CSRF : le state doit venir de NOUS, pour CET utilisateur, récemment."""
        try:
            value = self.fernet.decrypt(state.encode(), ttl=STATE_TTL_SECONDS).decode()
        except InvalidToken:
            return False
        return value == str(user_id)


def redirect_uri() -> str:
    return f"{settings.frontend_url.rstrip('/')}/settings/github/callback"


def authorize_url(state: str) -> str:
    params = {
        "client_id": settings.github_client_id,
        "redirect_uri": redirect_uri(),
        "scope": OAUTH_SCOPE,
        "state": state,
        "allow_signup": "false",
    }
    return f"{GITHUB_WEB}/login/oauth/authorize?{urlencode(params)}"


# ---------- API GitHub ----------


def _parse_date(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


class GitHubApi:
    def __init__(self, http: httpx.Client | None = None) -> None:
        self.http = http or httpx.Client(timeout=15)

    def exchange_code(self, code: str) -> tuple[str, str]:
        """Échange le `code` reçu au retour de GitHub contre un token. Renvoie (token, scope)."""
        res = self.http.post(
            f"{GITHUB_WEB}/login/oauth/access_token",
            data={
                "client_id": settings.github_client_id,
                "client_secret": settings.github_client_secret,
                "code": code,
                "redirect_uri": redirect_uri(),
            },
            headers={"Accept": "application/json"},
        )
        body = res.json() if res.status_code == 200 else {}
        token = body.get("access_token")
        if not token:
            raise GitHubAuthError(body.get("error_description") or "Code GitHub invalide")
        return token, body.get("scope", "")

    def revoke(self, token: str) -> None:
        """Retire l'autorisation de l'app sur le compte GitHub (au mieux, sans erreur)."""
        try:
            self.http.request(
                "DELETE",
                f"{GITHUB_API}/applications/{settings.github_client_id}/grant",
                auth=(settings.github_client_id, settings.github_client_secret),
                json={"access_token": token},
                headers={"Accept": "application/vnd.github+json"},
            )
        except httpx.HTTPError:
            pass

    def _get(self, token: str, path: str, params: dict[str, Any] | None = None) -> Any:
        try:
            res = self.http.get(
                f"{GITHUB_API}{path}",
                params=params,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28",
                },
            )
        except httpx.HTTPError as exc:
            raise GitHubError("GitHub ne répond pas") from exc
        if res.status_code == 401:
            raise GitHubAuthError("Token GitHub invalide")
        if res.status_code == 404:
            raise GitHubNotFoundError("Introuvable sur GitHub")
        if res.status_code >= 400:
            raise GitHubError(f"Erreur GitHub ({res.status_code})")
        return res.json()

    def get_user(self, token: str) -> Row:
        return self._get(token, "/user")

    def list_repos(self, token: str) -> list[Row]:
        return self._get(
            token,
            "/user/repos",
            {
                "sort": "pushed",
                "per_page": 100,
                "affiliation": "owner,collaborator,organization_member",
            },
        )

    def list_commits(
        self,
        token: str,
        repo: str,
        author: str | None,
        since: datetime,
        until: datetime,
        branch: str | None = None,
    ) -> list[Row]:
        """Commits de `author` (tous si None) sur la branche (par défaut : la principale)."""
        commits: list[Row] = []
        for page in range(1, MAX_COMMIT_PAGES + 1):
            params: dict[str, Any] = {
                "since": since.isoformat(),
                "until": until.isoformat(),
                "per_page": 100,
                "page": page,
            }
            if author:
                params["author"] = author
            if branch:
                params["sha"] = branch
            batch = self._get(token, f"/repos/{repo}/commits", params)
            commits.extend(batch)
            if len(batch) < 100:
                break
        return commits

    def list_recent_pulls(self, token: str, repo: str) -> list[Row]:
        """PR triées de la plus récemment modifiée à la plus ancienne."""
        return self._get(
            token,
            f"/repos/{repo}/pulls",
            {"state": "all", "sort": "updated", "direction": "desc", "per_page": MAX_PULLS},
        )

    def list_pull_commits(self, token: str, repo: str, number: int) -> list[Row]:
        return self._get(token, f"/repos/{repo}/pulls/{number}/commits", {"per_page": 100})

    def list_open_issues(self, token: str, repo: str) -> list[Row]:
        """Issues ouvertes (sans les PR, que GitHub renvoie aussi sur cette route)."""
        issues = self._get(
            token,
            f"/repos/{repo}/issues",
            {"state": "open", "sort": "updated", "direction": "desc", "per_page": 50},
        )
        return [i for i in issues if "pull_request" not in i]

    def list_user_events(self, token: str, login: str, page: int) -> list[Row]:
        """Activité récente de l'utilisateur (pushs, PR…), de la plus récente à la plus ancienne.

        Connecté avec son propre token, GitHub renvoie aussi l'activité des dépôts privés.
        """
        return self._get(token, f"/users/{login}/events", {"per_page": 100, "page": page})

    def search_pulls(self, token: str, query: str) -> list[Row]:
        """Recherche de PR sur tout GitHub (dépôts privés compris grâce au token)."""
        body = self._get(
            token,
            "/search/issues",
            {"q": f"is:pr {query}", "sort": "updated", "order": "desc", "per_page": 100},
        )
        return body.get("items", [])


def get_github_api() -> GitHubApi:
    return GitHubApi()


# ---------- Commits -> travail ----------


def _is_merge(commit: Row) -> bool:
    return len(commit.get("parents") or []) > 1


def _is_mine(commit: Row, login: str) -> bool:
    author = commit.get("author") or {}
    return str(author.get("login", "")).lower() == login.lower()


def _to_work_commit(commit: Row, pull: Row | None = None) -> WorkCommit:
    lines = (commit["commit"].get("message") or "").splitlines()
    message = lines[0].strip() if lines else ""
    return WorkCommit(
        sha=commit["sha"],
        message=message,
        authored_at=_parse_date(commit["commit"]["author"]["date"]),
        url=commit.get("html_url", ""),
        pr_number=pull["number"] if pull else None,
        pr_title=pull["title"] if pull else None,
        pr_url=pull.get("html_url") if pull else None,
    )


def collect_work_commits(
    api: GitHubApi, token: str, repo: str, login: str, since: datetime, until: datetime
) -> list[WorkCommit]:
    """Commits de `login` entre `since` (inclus) et `until` (exclu), reliés à leur PR si possible.

    - Les commits des PR sont lus PR par PR : on les trouve même si la PR a été fusionnée
      en « squash » (ils ne sont alors plus sur la branche principale).
    - Les commits de la branche principale complètent la liste. Un commit « squash »
      (« Titre (#12) ») d'une PR déjà comptée est ignoré pour ne pas compter deux fois.
    - Les commits de fusion (merge) ne sont pas du travail : ignorés.
    """

    def in_period(work: WorkCommit) -> bool:
        return since <= work.authored_at < until

    by_sha: dict[str, WorkCommit] = {}
    counted_pulls: set[int] = set()

    for pull in api.list_recent_pulls(token, repo):
        if _parse_date(pull["updated_at"]) < since:
            break  # triées par date de modification : les suivantes sont plus anciennes
        for commit in api.list_pull_commits(token, repo, pull["number"]):
            if _is_merge(commit) or not _is_mine(commit, login):
                continue
            work = _to_work_commit(commit, pull)
            if in_period(work):
                by_sha[work.sha] = work
                counted_pulls.add(pull["number"])

    for commit in api.list_commits(token, repo, login, since, until):
        if commit["sha"] in by_sha or _is_merge(commit):
            continue
        work = _to_work_commit(commit)
        squash = SQUASH_SUFFIX.search(work.message)
        if squash and int(squash.group(1)) in counted_pulls:
            continue
        if in_period(work):
            by_sha[work.sha] = work

    return list(by_sha.values())


# ---------- Base de données ----------


class GitHubConnectionRepository:
    """Lien entre le freelancer et GitHub. Passe par le JWT de l'utilisateur : RLS s'applique."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def get(self, owner_id: UUID) -> Row | None:
        res = (
            self.db.table("github_connections")
            .select("github_login, access_token, scope")
            .eq("owner_id", str(owner_id))
            .limit(1)
            .execute()
        )
        return res.data[0] if res.data else None

    def save(self, owner_id: UUID, login: str, encrypted_token: str, scope: str) -> None:
        self.db.table("github_connections").upsert(
            {
                "owner_id": str(owner_id),
                "github_login": login,
                "access_token": encrypted_token,
                "scope": scope,
                "updated_at": datetime.now().astimezone().isoformat(),
            }
        ).execute()

    def delete(self, owner_id: UUID) -> None:
        self.db.table("github_connections").delete().eq("owner_id", str(owner_id)).execute()


def get_github_repo(db: Client = Depends(get_db)) -> GitHubConnectionRepository:
    return GitHubConnectionRepository(db)
