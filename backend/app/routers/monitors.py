import asyncio
from datetime import UTC, datetime
from typing import Any, NoReturn
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from postgrest.exceptions import APIError

from app.auth import CurrentUser, get_current_user
from app.schemas.monitor import MonitorCreate, MonitorOut, MonitorUpdate
from app.services.emails import EmailSender, get_email_sender
from app.services.monitoring import (
    MonitorJobRepository,
    MonitorRepository,
    SiteChecker,
    apply_result,
    get_monitor_job_repo,
    get_monitor_repo,
    get_site_checker,
    uptime_percent,
)

router = APIRouter(prefix="/monitors", tags=["monitors"])


def to_out(row: dict[str, Any]) -> MonitorOut:
    checks = sorted(row.get("checks") or [], key=lambda c: c["checked_at"], reverse=True)
    return MonitorOut.model_validate(
        {**row, "recent_checks": checks, "uptime_percent": uptime_percent(checks)}
    )


def _found(row: dict[str, Any] | None) -> dict[str, Any]:
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Site introuvable")
    return row


def _raise_client_error(exc: APIError) -> NoReturn:
    # 42501 : la règle RLS refuse (client d'un autre utilisateur) ; 23503 : client inexistant
    if exc.code in {"42501", "23503"}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Client inconnu") from None
    raise exc


@router.get("", response_model=list[MonitorOut])
def list_monitors(repo: MonitorRepository = Depends(get_monitor_repo)):
    return [to_out(r) for r in repo.list()]


@router.post("", response_model=MonitorOut, status_code=status.HTTP_201_CREATED)
def create_monitor(
    payload: MonitorCreate,
    user: CurrentUser = Depends(get_current_user),
    repo: MonitorRepository = Depends(get_monitor_repo),
):
    try:
        return to_out(repo.create(user.id, payload.model_dump(mode="json")))
    except APIError as exc:
        _raise_client_error(exc)


@router.get("/{monitor_id}", response_model=MonitorOut)
def get_monitor(monitor_id: UUID, repo: MonitorRepository = Depends(get_monitor_repo)):
    return to_out(_found(repo.get(monitor_id)))


@router.patch("/{monitor_id}", response_model=MonitorOut)
def update_monitor(
    monitor_id: UUID,
    payload: MonitorUpdate,
    repo: MonitorRepository = Depends(get_monitor_repo),
):
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Aucun champ à modifier")
    if "url" in data:
        # Nouvelle adresse : on repart de zéro
        data.update(status="unknown", consecutive_failures=0, status_changed_at=None)
    try:
        return to_out(_found(repo.update(monitor_id, data)))
    except APIError as exc:
        _raise_client_error(exc)


@router.delete("/{monitor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_monitor(monitor_id: UUID, repo: MonitorRepository = Depends(get_monitor_repo)):
    if not repo.delete(monitor_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Site introuvable")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{monitor_id}/check", response_model=MonitorOut)
def check_now(
    monitor_id: UUID,
    repo: MonitorRepository = Depends(get_monitor_repo),
    job_repo: MonitorJobRepository = Depends(get_monitor_job_repo),
    sender: EmailSender = Depends(get_email_sender),
    checker: SiteChecker = Depends(get_site_checker),
):
    """Vérifie un site tout de suite (sans attendre la tâche des 5 minutes)."""
    _found(repo.get(monitor_id))  # RLS : vérifie que le site appartient bien au freelancer
    monitor = _found(job_repo.get(str(monitor_id)))
    result = asyncio.run(checker(monitor["url"]))
    apply_result(job_repo, sender, monitor, result, datetime.now(UTC))
    return to_out(_found(repo.get(monitor_id)))
