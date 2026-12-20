import hmac
from datetime import date

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.config import settings
from app.services.emails import EmailSender, get_email_sender
from app.services.monitoring import (
    MonitorJobRepository,
    SiteChecker,
    get_monitor_job_repo,
    get_site_checker,
    run_monitors,
)
from app.services.reminders import ReminderRepository, get_reminder_repo, run_reminders

router = APIRouter(prefix="/jobs", tags=["jobs"])


def require_jobs_secret(x_jobs_secret: str | None = Header(default=None)) -> None:
    # compare_digest : comparaison en temps constant (pas de fuite par le temps de réponse)
    if (
        not settings.jobs_secret
        or not x_jobs_secret
        or not hmac.compare_digest(x_jobs_secret, settings.jobs_secret)
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Clé de tâche invalide")


@router.post("/reminders", dependencies=[Depends(require_jobs_secret)])
def reminders_job(
    repo: ReminderRepository = Depends(get_reminder_repo),
    sender: EmailSender = Depends(get_email_sender),
) -> dict[str, int]:
    return run_reminders(repo, sender, date.today())


@router.post("/monitors", dependencies=[Depends(require_jobs_secret)])
def monitors_job(
    repo: MonitorJobRepository = Depends(get_monitor_job_repo),
    sender: EmailSender = Depends(get_email_sender),
    checker: SiteChecker = Depends(get_site_checker),
) -> dict[str, int]:
    """Appelé toutes les 5 minutes par Supabase pg_cron : vérifie tous les sites actifs."""
    return run_monitors(repo, sender, checker)
