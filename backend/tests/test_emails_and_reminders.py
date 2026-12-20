from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services.emails import Email, build_reminder_email, get_email_sender
from app.services.reminders import get_reminder_repo, reminder_to_send, run_reminders
from tests.test_invoices import invoice_payload

TODAY = date(2026, 12, 15)


class FakeSender:
    def __init__(self, fail: bool = False) -> None:
        self.sent: list[Email] = []
        self.fail = fail

    def send(self, email: Email) -> None:
        if self.fail:
            raise RuntimeError("Resend indisponible")
        self.sent.append(email)


def inv(due: date, status: str = "sent", reminders: list | None = None) -> dict:
    return {
        "id": "inv-1",
        "owner_id": "owner-1",
        "number": "INV-2026-0001",
        "status": status,
        "due_date": due.isoformat(),
        "currency": "EUR",
        "total": 138000,
        "public_token": "a" * 48,
        "client": {"name": "ACME", "email": "a@acme.com"},
        "reminders": reminders or [],
    }


def sent(kind: str, day: date) -> dict:
    return {"kind": kind, "sent_at": f"{day.isoformat()}T08:00:00+00:00"}


# ---------- Règles de relance (fonction pure) ----------


@pytest.mark.parametrize(
    ("days_until_due", "expected"),
    [(10, None), (4, None), (3, "before_due"), (1, "before_due"), (0, "due_today")],
)
def test_reminders_before_and_on_due_date(days_until_due: int, expected) -> None:
    assert reminder_to_send(inv(TODAY + timedelta(days=days_until_due)), TODAY) == expected


def test_before_due_sent_only_once() -> None:
    invoice = inv(TODAY + timedelta(days=2), reminders=[sent("before_due", TODAY)])
    assert reminder_to_send(invoice, TODAY) is None


def test_overdue_every_7_days() -> None:
    due = TODAY - timedelta(days=7)
    assert reminder_to_send(inv(due, "overdue"), TODAY) == "overdue"
    assert reminder_to_send(inv(TODAY - timedelta(days=6), "overdue"), TODAY) is None


def test_overdue_waits_7_days_after_last_reminder() -> None:
    due = TODAY - timedelta(days=14)
    last = TODAY - timedelta(days=3)
    assert reminder_to_send(inv(due, "overdue", [sent("overdue", last)]), TODAY) is None
    last = TODAY - timedelta(days=7)
    assert reminder_to_send(inv(due, "overdue", [sent("overdue", last)]), TODAY) == "overdue"


def test_max_three_overdue_reminders() -> None:
    due = TODAY - timedelta(days=60)
    history = [sent("overdue", TODAY - timedelta(days=d)) for d in (50, 40, 30)]
    assert reminder_to_send(inv(due, "overdue", history), TODAY) is None


@pytest.mark.parametrize("status", ["draft", "paid", "cancelled"])
def test_no_reminder_for_closed_invoices(status: str) -> None:
    assert reminder_to_send(inv(TODAY, status), TODAY) is None


def test_reminder_email_content() -> None:
    email = build_reminder_email(inv(TODAY), {"company": "Reda Dev"}, "due_today")
    assert email.to == "a@acme.com"
    assert "INV-2026-0001" in email.subject
    assert "Reda Dev" in email.html
    assert "/i/" + "a" * 48 in email.html


# ---------- Tâche complète ----------


class FakeReminderRepo:
    def __init__(self, invoices: list[dict]) -> None:
        self.invoices = invoices
        self.recorded: list[tuple[str, str]] = []
        self.overdue: list[str] = []

    def open_invoices(self):
        return self.invoices

    def get_profile(self, user_id):
        return {"company": "Reda Dev"}

    def mark_overdue(self, invoice_id):
        self.overdue.append(invoice_id)

    def record_reminder(self, invoice_id, kind):
        self.recorded.append((invoice_id, kind))


def test_run_marks_overdue_and_sends() -> None:
    repo = FakeReminderRepo([inv(TODAY - timedelta(days=7), "sent")])
    sender = FakeSender()
    stats = run_reminders(repo, sender, TODAY)
    assert repo.overdue == ["inv-1"]
    assert repo.recorded == [("inv-1", "overdue")]
    assert len(sender.sent) == 1
    assert stats == {"checked": 1, "marked_overdue": 1, "sent": 1, "errors": 0}


def test_run_does_not_record_reminder_when_email_fails() -> None:
    repo = FakeReminderRepo([inv(TODAY)])
    stats = run_reminders(repo, FakeSender(fail=True), TODAY)
    assert repo.recorded == []  # sera retentée au prochain passage
    assert stats["errors"] == 1


def test_jobs_endpoint_requires_secret(monkeypatch) -> None:
    monkeypatch.setattr(settings, "jobs_secret", "s3cret")
    app.dependency_overrides[get_reminder_repo] = lambda: FakeReminderRepo([])
    app.dependency_overrides[get_email_sender] = lambda: FakeSender()
    try:
        client = TestClient(app)
        assert client.post("/jobs/reminders").status_code == 401
        bad = client.post("/jobs/reminders", headers={"X-Jobs-Secret": "faux"})
        assert bad.status_code == 401
        ok = client.post("/jobs/reminders", headers={"X-Jobs-Secret": "s3cret"})
        assert ok.status_code == 200
        assert ok.json()["checked"] == 0
    finally:
        app.dependency_overrides.clear()


def test_jobs_endpoint_disabled_without_configured_secret(monkeypatch) -> None:
    monkeypatch.setattr(settings, "jobs_secret", "")
    res = TestClient(app).post("/jobs/reminders", headers={"X-Jobs-Secret": ""})
    assert res.status_code == 401


# ---------- Envoi d'une facture ----------


@pytest.fixture
def sender() -> FakeSender:
    return FakeSender()


@pytest.fixture
def mail_api(api: TestClient, sender: FakeSender) -> TestClient:
    app.dependency_overrides[get_email_sender] = lambda: sender
    return api


def test_send_invoice_emails_pdf_and_marks_sent(mail_api: TestClient, sender) -> None:
    client_id = mail_api.post("/clients", json={"name": "A", "email": "a@a.com"}).json()["id"]
    created = mail_api.post("/invoices", json=invoice_payload(client_id)).json()

    res = mail_api.post(f"/invoices/{created['id']}/send")
    assert res.status_code == 200
    assert res.json()["status"] == "sent"
    assert sender.sent[0].to == "a@a.com"
    assert sender.sent[0].attachments[0].content.startswith(b"%PDF")


def test_cannot_send_cancelled_invoice(mail_api: TestClient, sender) -> None:
    client_id = mail_api.post("/clients", json={"name": "A", "email": "a@a.com"}).json()["id"]
    created = mail_api.post("/invoices", json=invoice_payload(client_id)).json()
    mail_api.post(f"/invoices/{created['id']}/cancel")
    assert mail_api.post(f"/invoices/{created['id']}/send").status_code == 409
    assert sender.sent == []


def test_resend_error_message_is_kept(monkeypatch) -> None:
    import httpx
    import pytest

    from app.services.emails import Email, EmailError, EmailSender

    def fake_post(*args, **kwargs):
        return httpx.Response(
            403, json={"message": "You can only send testing emails to your own email address"}
        )

    monkeypatch.setattr(httpx, "post", fake_post)
    with pytest.raises(EmailError, match="own email address"):
        EmailSender("re_test", "Invoicely <onboarding@resend.dev>").send(
            Email(to="client@test.dev", subject="s", html="<p>x</p>")
        )
