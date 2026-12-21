"""Surveillance des sites livrés aux clients.

Toutes les 5 minutes, POST /jobs/monitors vérifie chaque site actif :
- en ligne = le serveur répond avec un code HTTP < 400 en moins de 10 secondes ;
- un site n'est déclaré « hors ligne » qu'après 2 échecs de suite (évite les fausses alertes) ;
- un email part quand un site tombe, puis quand il revient.
"""

from __future__ import annotations

import asyncio
import ipaddress
import socket
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlsplit
from uuid import UUID

import httpx
from fastapi import Depends
from supabase import Client

from app.config import settings
from app.db import get_admin_db, get_db
from app.services.emails import Email, EmailSender
from app.services.pdf import _env

Row = dict[str, Any]

FAILURES_BEFORE_DOWN = 2
CHECK_TIMEOUT_SECONDS = 10
MAX_PARALLEL_CHECKS = 10
RECENT_CHECKS = 48  # 48 x 5 min = les 4 dernières heures
KEEP_CHECKS_DAYS = 7
USER_AGENT = "InvoicelyMonitor/1.0 (+surveillance de disponibilite)"


# ---------- 1. Vérifier un site ----------


@dataclass(frozen=True)
class CheckResult:
    is_up: bool
    status_code: int | None = None
    response_ms: int | None = None
    error: str | None = None


SiteChecker = Callable[[str], Awaitable[CheckResult]]


async def is_public_host(host: str) -> bool:
    """Refuse les adresses internes (localhost, 10.x, 192.168.x, 169.254.x…).

    Sans ça, quelqu'un pourrait demander au serveur d'appeler ses propres services internes.
    """
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, None)
    except socket.gaierror:
        return False
    addresses = {info[4][0] for info in infos}
    return bool(addresses) and all(ipaddress.ip_address(a).is_global for a in addresses)


async def check_site(url: str) -> CheckResult:
    host = urlsplit(url).hostname
    if not host:
        return CheckResult(False, error="Adresse invalide")
    if not await is_public_host(host):
        return CheckResult(False, error="Adresse introuvable ou non autorisée")

    start = time.perf_counter()
    try:
        # Pas de suivi des redirections : un 301/302 prouve déjà que le serveur répond,
        # et on évite d'être redirigé vers une adresse interne.
        async with httpx.AsyncClient(
            timeout=CHECK_TIMEOUT_SECONDS,
            follow_redirects=False,
            headers={"User-Agent": USER_AGENT},
        ) as http:
            res = await http.get(url)
    except httpx.TimeoutException:
        return CheckResult(False, error=f"Pas de réponse en {CHECK_TIMEOUT_SECONDS} s")
    except httpx.HTTPError as exc:
        return CheckResult(False, error=f"Connexion impossible ({type(exc).__name__})")
    elapsed = round((time.perf_counter() - start) * 1000)
    if res.status_code >= 400:
        return CheckResult(False, res.status_code, elapsed, f"Erreur HTTP {res.status_code}")
    return CheckResult(True, res.status_code, elapsed)


def get_site_checker() -> SiteChecker:
    return check_site


# ---------- 2. Décider du nouvel état (fonction pure, facile à tester) ----------


@dataclass(frozen=True)
class Transition:
    status: str
    consecutive_failures: int
    event: str | None  # "down" (le site vient de tomber), "up" (il revient) ou None


def next_state(status: str, consecutive_failures: int, is_up: bool) -> Transition:
    if is_up:
        return Transition("up", 0, "up" if status == "down" else None)
    failures = consecutive_failures + 1
    if status != "down" and failures >= FAILURES_BEFORE_DOWN:
        return Transition("down", failures, "down")
    return Transition(status, failures, None)


def uptime_percent(checks: list[Row]) -> float | None:
    if not checks:
        return None
    up = sum(1 for c in checks if c["is_up"])
    return round(100 * up / len(checks), 1)


# ---------- 3. Accès à la base ----------


class MonitorRepository:
    """Requêtes faites AVEC le token du freelancer (RLS : il ne voit que ses sites)."""

    SELECT = (
        "*, client:clients(id, name),"
        " checks:monitor_checks(is_up, status_code, response_ms, error, checked_at)"
    )

    def __init__(self, db: Client) -> None:
        self.db = db

    def _query(self):  # type renvoyé : constructeur de requête postgrest
        return (
            self.db.table("monitors")
            .select(self.SELECT)
            .order("checked_at", desc=True, foreign_table="checks")
            .limit(RECENT_CHECKS, foreign_table="checks")
        )

    def list(self) -> list[Row]:
        return self._query().order("created_at", desc=True).execute().data

    def get(self, monitor_id: UUID) -> Row | None:
        res = self._query().eq("id", str(monitor_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def create(self, owner_id: UUID, data: Row) -> Row:
        res = self.db.table("monitors").insert({**data, "owner_id": str(owner_id)}).execute()
        return self.get(res.data[0]["id"]) or res.data[0]

    def update(self, monitor_id: UUID, data: Row) -> Row | None:
        res = self.db.table("monitors").update(data).eq("id", str(monitor_id)).execute()
        return self.get(monitor_id) if res.data else None

    def delete(self, monitor_id: UUID) -> bool:
        res = self.db.table("monitors").delete().eq("id", str(monitor_id)).execute()
        return bool(res.data)


def get_monitor_repo(db: Client = Depends(get_db)) -> MonitorRepository:
    return MonitorRepository(db)


class MonitorJobRepository:
    """Requêtes de la tâche planifiée : clé secrète (pas d'utilisateur connecté)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def active_monitors(self) -> list[Row]:
        return self.db.table("monitors").select("*").eq("is_active", True).execute().data

    def get(self, monitor_id: str) -> Row | None:
        res = self.db.table("monitors").select("*").eq("id", monitor_id).limit(1).execute()
        return res.data[0] if res.data else None

    def save(self, monitor_id: str, check: Row, fields: Row) -> None:
        self.db.table("monitor_checks").insert({"monitor_id": monitor_id, **check}).execute()
        self.db.table("monitors").update(fields).eq("id", monitor_id).execute()

    def owner_email(self, owner_id: str) -> str | None:
        res = self.db.auth.admin.get_user_by_id(owner_id)
        return res.user.email if res and res.user else None

    def purge_checks_before(self, before: datetime) -> None:
        self.db.table("monitor_checks").delete().lt("checked_at", before.isoformat()).execute()


def get_monitor_job_repo() -> MonitorJobRepository:
    return MonitorJobRepository(get_admin_db())


# ---------- 4. Alerte par email ----------


def build_monitor_email(to: str, monitor: Row, event: str, result: CheckResult) -> Email:
    subject = (
        f"🔴 {monitor['name']} est hors ligne"
        if event == "down"
        else f"🟢 {monitor['name']} est de nouveau en ligne"
    )
    html = _env.get_template("email_monitor.html").render(
        event=event,
        name=monitor["name"],
        url=monitor["url"],
        error=result.error,
        response_ms=result.response_ms,
        link=f"{settings.frontend_url}/sites",
    )
    return Email(to=to, subject=subject, html=html)


# ---------- 5. La tâche ----------


async def _check_all(monitors: list[Row], checker: SiteChecker) -> list[CheckResult]:
    limit = asyncio.Semaphore(MAX_PARALLEL_CHECKS)

    async def one(url: str) -> CheckResult:
        async with limit:
            try:
                return await checker(url)
            except Exception as exc:  # un site bizarre ne doit pas casser toute la tâche
                return CheckResult(False, error=f"Erreur inattendue ({type(exc).__name__})")

    return await asyncio.gather(*(one(m["url"]) for m in monitors))


def apply_result(
    repo: MonitorJobRepository,
    sender: EmailSender,
    monitor: Row,
    result: CheckResult,
    now: datetime,
) -> str | None:
    """Enregistre une vérification, met à jour l'état du site et envoie l'alerte si besoin."""
    t = next_state(monitor["status"], monitor["consecutive_failures"], result.is_up)
    fields: Row = {
        "status": t.status,
        "consecutive_failures": t.consecutive_failures,
        "last_checked_at": now.isoformat(),
        "last_status_code": result.status_code,
        "last_response_ms": result.response_ms,
        "last_error": result.error,
    }
    if t.status != monitor["status"]:
        fields["status_changed_at"] = now.isoformat()
    check = {
        "checked_at": now.isoformat(),
        "is_up": result.is_up,
        "status_code": result.status_code,
        "response_ms": result.response_ms,
        "error": result.error,
    }
    repo.save(monitor["id"], check, fields)

    if t.event:
        try:
            email = repo.owner_email(monitor["owner_id"])
            if email:
                sender.send(build_monitor_email(email, monitor, t.event, result))
        except Exception as exc:  # l'état est enregistré même si l'email échoue
            print(f"[monitors] alerte non envoyée pour {monitor['id']} : {exc}", flush=True)
    return t.event


def run_monitors(
    repo: MonitorJobRepository,
    sender: EmailSender,
    checker: SiteChecker,
    now: datetime | None = None,
) -> dict[str, int]:
    now = now or datetime.now(UTC)
    monitors = repo.active_monitors()
    results = asyncio.run(_check_all(monitors, checker))
    stats = {"checked": 0, "up": 0, "down": 0, "alerts": 0, "errors": 0}
    for monitor, result in zip(monitors, results, strict=True):
        try:
            event = apply_result(repo, sender, monitor, result, now)
        except Exception as exc:
            print(f"[monitors] échec pour {monitor['id']} : {exc}", flush=True)
            stats["errors"] += 1
            continue
        stats["checked"] += 1
        stats["up" if result.is_up else "down"] += 1
        stats["alerts"] += 1 if event else 0
    repo.purge_checks_before(now - timedelta(days=KEEP_CHECKS_DAYS))
    return stats
