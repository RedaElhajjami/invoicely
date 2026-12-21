"""Paiement des factures avec Stripe Checkout + enregistrement idempotent des paiements."""

import hashlib
import logging
from datetime import UTC, datetime
from typing import Any

import stripe
from postgrest.exceptions import APIError
from supabase import Client

from app.config import settings
from app.db import get_admin_db

Row = dict[str, Any]

logger = logging.getLogger(__name__)


class PaymentsDisabledError(Exception):
    """STRIPE_SECRET_KEY n'est pas configurée."""


class PaymentProviderError(Exception):
    """Stripe a refusé de créer la page de paiement (clé invalide, compte incomplet…)."""


class InvalidWebhookError(Exception):
    """Signature Stripe absente ou invalide."""


class StripeGateway:
    """Tout ce qui parle à Stripe, au même endroit (facile à remplacer dans les tests)."""

    def __init__(self, secret_key: str, webhook_secret: str) -> None:
        self.client = stripe.StripeClient(secret_key) if secret_key else None
        self.webhook_secret = webhook_secret

    def create_checkout_session(self, invoice: Row, public_token: str) -> tuple[str, str]:
        """Crée une page de paiement Stripe. Renvoie (session_id, url)."""
        if self.client is None:
            raise PaymentsDisabledError
        invoice_url = f"{settings.frontend_url}/i/{public_token}"
        # La clé change avec l'adresse du site : réutiliser une clé avec d'autres paramètres
        # (ex. test en local puis en ligne) fait échouer Stripe pendant 24 h.
        url_hash = hashlib.sha256(invoice_url.encode()).hexdigest()[:12]
        try:
            session = self._create_session(invoice, invoice_url, url_hash)
        except stripe.StripeError as exc:
            logger.error("Stripe checkout refusé pour la facture %s : %s", invoice["id"], exc)
            raise PaymentProviderError(exc.user_message or str(exc)) from exc
        return session.id, session.url or ""

    def _create_session(self, invoice: Row, invoice_url: str, url_hash: str) -> Any:
        assert self.client is not None
        return self.client.v1.checkout.sessions.create(
            params={
                "mode": "payment",
                "line_items": [
                    {
                        "quantity": 1,
                        "price_data": {
                            "currency": invoice["currency"].lower(),
                            "unit_amount": invoice["total"],  # déjà en centimes
                            "product_data": {"name": f"Facture {invoice['number']}"},
                        },
                    }
                ],
                "client_reference_id": invoice["id"],
                "metadata": {"invoice_id": invoice["id"]},
                "payment_intent_data": {"metadata": {"invoice_id": invoice["id"]}},
                "success_url": f"{invoice_url}?paid=1",
                "cancel_url": invoice_url,
            },
            # Deux clics rapides sur « Payer » ne créent pas deux sessions
            options={"idempotency_key": f"checkout-{invoice['id']}-{invoice['total']}-{url_hash}"},
        )

    def parse_event(self, payload: bytes, signature: str | None) -> Row:
        """Vérifie la signature du webhook et renvoie l'événement sous forme de dict."""
        if not self.webhook_secret or not signature:
            raise InvalidWebhookError
        try:
            event = stripe.Webhook.construct_event(payload, signature, self.webhook_secret)
        except (ValueError, stripe.SignatureVerificationError) as exc:
            raise InvalidWebhookError from exc
        return event.to_dict()


def get_stripe() -> StripeGateway:
    return StripeGateway(settings.stripe_secret_key, settings.stripe_webhook_secret)


class PaymentRepository:
    """Écritures faites par le webhook (pas d'utilisateur connecté : clé secrète)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def get_invoice(self, invoice_id: str) -> Row | None:
        res = (
            self.db.table("invoices")
            .select("id, status, total, currency")
            .eq("id", invoice_id)
            .limit(1)
            .execute()
        )
        return res.data[0] if res.data else None

    def save_checkout_session(self, invoice_id: str, session_id: str) -> None:
        self.db.table("invoices").update({"stripe_session_id": session_id}).eq(
            "id", invoice_id
        ).execute()

    def record_payment(
        self, invoice_id: str, payment_intent: str, amount: int, currency: str
    ) -> bool:
        """Enregistre le paiement. Renvoie False s'il était déjà enregistré (idempotence)."""
        try:
            self.db.table("payments").insert(
                {
                    "invoice_id": invoice_id,
                    "stripe_payment_intent": payment_intent,
                    "amount": amount,
                    "currency": currency.upper(),
                }
            ).execute()
        except APIError as exc:
            if exc.code == "23505":  # contrainte unique : paiement déjà enregistré
                return False
            raise
        return True

    def mark_paid(self, invoice_id: str) -> None:
        # Le filtre neq rend l'opération idempotente : paid_at n'est jamais écrasé
        self.db.table("invoices").update(
            {"status": "paid", "paid_at": datetime.now(UTC).isoformat()}
        ).eq("id", invoice_id).neq("status", "paid").execute()


def get_payment_repo() -> PaymentRepository:
    return PaymentRepository(get_admin_db())


PAID_EVENTS = {"checkout.session.completed", "checkout.session.async_payment_succeeded"}


def handle_stripe_event(event: Row, repo: PaymentRepository) -> str:
    """Traite un événement Stripe. Renvoie ce qui a été fait (utile pour les logs et les tests)."""
    if event.get("type") not in PAID_EVENTS:
        return "ignored"

    session = event["data"]["object"]
    if session.get("payment_status") != "paid":
        return "not_paid_yet"

    invoice_id = (session.get("metadata") or {}).get("invoice_id")
    invoice = repo.get_invoice(invoice_id) if invoice_id else None
    if invoice is None:
        return "unknown_invoice"

    created = repo.record_payment(
        invoice_id,
        session["payment_intent"],
        session["amount_total"],
        session["currency"],
    )
    repo.mark_paid(invoice_id)
    return "paid" if created else "duplicate"
