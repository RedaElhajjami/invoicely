"""Relances automatiques : 3 jours avant l'échéance, le jour même, puis tous les 7 jours
de retard (3 relances de retard maximum)."""

from datetime import date, datetime
from typing import Any

from supabase import Client

from app.db import get_admin_db
from app.services.emails import EmailSender, build_reminder_email

MAX_OVERDUE_REMINDERS = 3
OVERDUE_INTERVAL_DAYS = 7
BEFORE_DUE_DAYS = 3


def _as_date(value: Any) -> date:
    if isinstance(value, date):
        return value
    return datetime.fromisoformat(str(value).replace("Z", "+00:00")).date()


def reminder_to_send(invoice: dict[str, Any], today: date) -> str | None:
    """Décide quelle relance envoyer aujourd'hui (ou aucune). Fonction pure, facile à tester.

    Robuste aux jours manqués : si la tâche n'a pas tourné un jour, elle rattrape le lendemain.
    """
    if invoice["status"] not in {"sent", "overdue"}:
        return None

    due = _as_date(invoice["due_date"])
    reminders = invoice.get("reminders") or []
    kinds = [r["kind"] for r in reminders]
    days_until_due = (due - today).days

    if 0 < days_until_due <= BEFORE_DUE_DAYS:
        return None if "before_due" in kinds else "before_due"

    if days_until_due == 0:
        return None if "due_today" in kinds else "due_today"

    if days_until_due < 0:
        overdue_dates = [_as_date(r["sent_at"]) for r in reminders if r["kind"] == "overdue"]
        if len(overdue_dates) >= MAX_OVERDUE_REMINDERS:
            return None
        last = max(overdue_dates, default=due)
        if (today - last).days >= OVERDUE_INTERVAL_DAYS:
            return "overdue"

    return None


class ReminderRepository:
    def __init__(self, db: Client) -> None:
        self.db = db

    def open_invoices(self) -> list[dict[str, Any]]:
        res = (
            self.db.table("invoices")
            .select("*, client:clients(name, email), reminders(kind, sent_at)")
            .in_("status", ["sent", "overdue"])
            .execute()
        )
        return res.data

    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        res = self.db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
        return res.data[0] if res.data else None

    def mark_overdue(self, invoice_id: str) -> None:
        self.db.table("invoices").update({"status": "overdue"}).eq("id", invoice_id).eq(
            "status", "sent"
        ).execute()

    def record_reminder(self, invoice_id: str, kind: str) -> None:
        self.db.table("reminders").insert({"invoice_id": invoice_id, "kind": kind}).execute()


def get_reminder_repo() -> ReminderRepository:
    return ReminderRepository(get_admin_db())


def run_reminders(repo: ReminderRepository, sender: EmailSender, today: date) -> dict[str, int]:
    """Passe les factures échues en « en retard » et envoie les relances du jour."""
    stats = {"checked": 0, "marked_overdue": 0, "sent": 0, "errors": 0}
    for invoice in repo.open_invoices():
        stats["checked"] += 1
        if invoice["status"] == "sent" and _as_date(invoice["due_date"]) < today:
            repo.mark_overdue(invoice["id"])
            invoice["status"] = "overdue"
            stats["marked_overdue"] += 1

        kind = reminder_to_send(invoice, today)
        if kind is None:
            continue
        try:
            profile = repo.get_profile(invoice["owner_id"])
            sender.send(build_reminder_email(invoice, profile, kind))
            repo.record_reminder(invoice["id"], kind)
            stats["sent"] += 1
        except Exception as exc:  # une facture en erreur ne bloque pas les autres
            print(f"[reminders] échec pour {invoice['id']} : {exc}", flush=True)
            stats["errors"] += 1
    return stats
