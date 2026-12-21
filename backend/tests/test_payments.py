import hashlib
import hmac
import json
import time
from typing import Any

import pytest
import stripe
from fastapi.testclient import TestClient

from app.config import Settings, settings
from app.main import app
from app.services.payments import (
    PaymentsDisabledError,
    StripeGateway,
    get_payment_repo,
    get_stripe,
)
from tests.test_invoices import invoice_payload

WEBHOOK_SECRET = "whsec_test_secret"


class FakePaymentRepo:
    """Simule la table payments avec sa contrainte unique sur stripe_payment_intent."""

    def __init__(self, invoice_repo) -> None:
        self.invoice_repo = invoice_repo
        self.payments: dict[str, dict[str, Any]] = {}
        self.sessions: dict[str, str] = {}

    def get_invoice(self, invoice_id: str):
        return self.invoice_repo.rows.get(invoice_id)

    def save_checkout_session(self, invoice_id: str, session_id: str) -> None:
        self.sessions[invoice_id] = session_id

    def record_payment(self, invoice_id, payment_intent, amount, currency) -> bool:
        if payment_intent in self.payments:
            return False
        self.payments[payment_intent] = {"invoice_id": invoice_id, "amount": amount}
        return True

    def mark_paid(self, invoice_id: str) -> None:
        row = self.invoice_repo.rows[invoice_id]
        if row["status"] != "paid":
            row["status"] = "paid"
            row["paid_at"] = "2026-12-15T12:00:00+00:00"


class FakeCheckoutGateway(StripeGateway):
    """Vérifie les vraies signatures, mais ne contacte pas Stripe pour créer une session."""

    def __init__(self, enabled: bool = True) -> None:
        super().__init__("", WEBHOOK_SECRET)
        self.enabled = enabled

    def create_checkout_session(self, invoice, public_token):
        if not self.enabled:
            raise PaymentsDisabledError
        return "cs_test_123", "https://checkout.stripe.com/c/pay/cs_test_123"


def signed(payload: dict) -> tuple[bytes, str]:
    """Signe un événement exactement comme le fait Stripe."""
    body = json.dumps(payload).encode()
    timestamp = int(time.time())
    signature = hmac.new(
        WEBHOOK_SECRET.encode(), f"{timestamp}.".encode() + body, hashlib.sha256
    ).hexdigest()
    return body, f"t={timestamp},v1={signature}"


def paid_event(invoice_id: str, payment_intent: str = "pi_123", amount: int = 138000) -> dict:
    return {
        "id": "evt_123",
        "object": "event",
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "id": "cs_test_123",
                "object": "checkout.session",
                "payment_status": "paid",
                "payment_intent": payment_intent,
                "amount_total": amount,
                "currency": "eur",
                "metadata": {"invoice_id": invoice_id},
            }
        },
    }


@pytest.fixture
def payment_repo(invoice_repo) -> FakePaymentRepo:
    return FakePaymentRepo(invoice_repo)


@pytest.fixture
def stripe_api(api: TestClient, payment_repo: FakePaymentRepo) -> TestClient:
    app.dependency_overrides[get_payment_repo] = lambda: payment_repo
    app.dependency_overrides[get_stripe] = lambda: FakeCheckoutGateway()
    return api


@pytest.fixture
def sent_invoice(stripe_api: TestClient, invoice_repo) -> dict:
    client_id = stripe_api.post("/clients", json={"name": "A", "email": "a@a.com"}).json()["id"]
    inv = stripe_api.post("/invoices", json=invoice_payload(client_id)).json()
    invoice_repo.rows[inv["id"]]["status"] = "sent"
    return invoice_repo.rows[inv["id"]]


def test_checkout_returns_stripe_url(stripe_api, sent_invoice, payment_repo) -> None:
    res = stripe_api.post(f"/public/invoices/{sent_invoice['public_token']}/checkout")
    assert res.status_code == 200
    assert res.json()["url"].startswith("https://checkout.stripe.com/")
    assert payment_repo.sessions[sent_invoice["id"]] == "cs_test_123"


def test_checkout_refused_for_paid_invoice(stripe_api, sent_invoice) -> None:
    sent_invoice["status"] = "paid"
    res = stripe_api.post(f"/public/invoices/{sent_invoice['public_token']}/checkout")
    assert res.status_code == 409


def test_checkout_without_stripe_key_returns_503(stripe_api, sent_invoice) -> None:
    app.dependency_overrides[get_stripe] = lambda: FakeCheckoutGateway(enabled=False)
    res = stripe_api.post(f"/public/invoices/{sent_invoice['public_token']}/checkout")
    assert res.status_code == 503


def test_webhook_rejects_bad_signature(stripe_api, sent_invoice) -> None:
    body, _ = signed(paid_event(sent_invoice["id"]))
    res = stripe_api.post(
        "/webhooks/stripe", content=body, headers={"Stripe-Signature": "t=1,v1=faux"}
    )
    assert res.status_code == 400
    assert sent_invoice["status"] == "sent"


def test_webhook_rejects_missing_signature(stripe_api, sent_invoice) -> None:
    body, _ = signed(paid_event(sent_invoice["id"]))
    assert stripe_api.post("/webhooks/stripe", content=body).status_code == 400


def test_webhook_marks_invoice_paid(stripe_api, sent_invoice, payment_repo) -> None:
    body, sig = signed(paid_event(sent_invoice["id"]))
    res = stripe_api.post("/webhooks/stripe", content=body, headers={"Stripe-Signature": sig})
    assert res.json() == {"result": "paid"}
    assert sent_invoice["status"] == "paid"
    assert sent_invoice["paid_at"] is not None
    assert len(payment_repo.payments) == 1


def test_webhook_is_idempotent(stripe_api, sent_invoice, payment_repo) -> None:
    """Stripe peut renvoyer le même événement : jamais deux paiements."""
    body, sig = signed(paid_event(sent_invoice["id"]))
    headers = {"Stripe-Signature": sig}
    stripe_api.post("/webhooks/stripe", content=body, headers=headers)
    second = stripe_api.post("/webhooks/stripe", content=body, headers=headers)
    assert second.json() == {"result": "duplicate"}
    assert len(payment_repo.payments) == 1


def test_webhook_ignores_other_events(stripe_api, sent_invoice) -> None:
    event = {**paid_event(sent_invoice["id"]), "type": "customer.created"}
    body, sig = signed(event)
    res = stripe_api.post("/webhooks/stripe", content=body, headers={"Stripe-Signature": sig})
    assert res.json() == {"result": "ignored"}
    assert sent_invoice["status"] == "sent"


def test_webhook_unpaid_session_does_nothing(stripe_api, sent_invoice) -> None:
    event = paid_event(sent_invoice["id"])
    event["data"]["object"]["payment_status"] = "unpaid"
    body, sig = signed(event)
    res = stripe_api.post("/webhooks/stripe", content=body, headers={"Stripe-Signature": sig})
    assert res.json() == {"result": "not_paid_yet"}
    assert sent_invoice["status"] == "sent"


class FailingStripeGateway(StripeGateway):
    """Comme le vrai, mais Stripe répond par une erreur (clé invalide, clé déjà utilisée…)."""

    def __init__(self) -> None:
        super().__init__("sk_test_faux", WEBHOOK_SECRET)

    def _create_session(self, invoice, invoice_url, url_hash):
        raise stripe.InvalidRequestError("Keys for idempotent requests can only be used…", None)


def test_stripe_error_becomes_clear_502_with_cors(stripe_api, sent_invoice) -> None:
    app.dependency_overrides[get_stripe] = FailingStripeGateway
    res = stripe_api.post(
        f"/public/invoices/{sent_invoice['public_token']}/checkout",
        headers={"Origin": settings.frontend_url},
    )
    assert res.status_code == 502
    assert res.json()["detail"].startswith("Stripe a refusé le paiement")
    # Une vraie réponse (pas un crash) : le navigateur reçoit l'en-tête CORS et voit l'erreur
    assert res.headers["access-control-allow-origin"] == settings.frontend_url


def test_frontend_url_trailing_slash_is_removed() -> None:
    assert Settings(frontend_url=" https://devnest.app/ ").frontend_url == "https://devnest.app"
