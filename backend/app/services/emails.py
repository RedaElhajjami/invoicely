"""Envoi des emails (Resend) : facture et relances."""

import base64
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.config import settings
from app.services.pdf import _env, format_date_fr, format_money, render_invoice_pdf

RESEND_URL = "https://api.resend.com/emails"


@dataclass
class Attachment:
    filename: str
    content: bytes


@dataclass
class Email:
    to: str
    subject: str
    html: str
    attachments: list[Attachment] = field(default_factory=list)


class EmailError(Exception):
    """Resend a refusé l'email. Le message vient de Resend (ex. domaine non vérifié)."""


class EmailSender:
    def __init__(self, api_key: str, sender: str) -> None:
        self.api_key = api_key
        self.sender = sender

    def send(self, email: Email) -> None:
        if not self.api_key:
            # Mode développement : pas de clé, on affiche l'email au lieu de l'envoyer
            print(f"[email] (non envoyé, RESEND_API_KEY vide) à={email.to} sujet={email.subject}")
            return
        res = httpx.post(
            RESEND_URL,
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={
                "from": self.sender,
                "to": [email.to],
                "subject": email.subject,
                "html": email.html,
                "attachments": [
                    {"filename": a.filename, "content": base64.b64encode(a.content).decode()}
                    for a in email.attachments
                ],
            },
            timeout=15,
        )
        if res.status_code >= 400:
            try:
                detail = res.json().get("message") or res.text
            except ValueError:
                detail = res.text
            print(f"[email] refusé par Resend ({res.status_code}) : {detail}", flush=True)
            raise EmailError(detail)


def get_email_sender() -> EmailSender:
    return EmailSender(settings.resend_api_key, settings.email_from)


def _context(invoice: dict[str, Any], profile: dict[str, Any] | None) -> dict[str, Any]:
    profile = profile or {}
    return {
        "client_name": (invoice.get("client") or {}).get("name", ""),
        "issuer": profile.get("company") or profile.get("full_name") or "Votre prestataire",
        "number": invoice["number"],
        "total": format_money(invoice["total"], invoice["currency"]),
        "due_date": format_date_fr(invoice["due_date"]),
        "link": f"{settings.frontend_url}/i/{invoice['public_token']}",
    }


def build_invoice_email(invoice: dict[str, Any], profile: dict[str, Any] | None) -> Email:
    ctx = _context(invoice, profile)
    return Email(
        to=invoice["client"]["email"],
        subject=f"Facture {ctx['number']} de {ctx['issuer']}",
        html=_env.get_template("email_invoice.html").render(**ctx),
        attachments=[Attachment(f"{invoice['number']}.pdf", render_invoice_pdf(invoice, profile))],
    )


REMINDER_SUBJECTS = {
    "before_due": "Rappel : facture {number} à régler le {due_date}",
    "due_today": "Facture {number} à régler aujourd'hui",
    "overdue": "Facture {number} en retard de paiement",
}


def build_reminder_email(
    invoice: dict[str, Any], profile: dict[str, Any] | None, kind: str
) -> Email:
    ctx = _context(invoice, profile)
    return Email(
        to=invoice["client"]["email"],
        subject=REMINDER_SUBJECTS[kind].format(**ctx),
        html=_env.get_template("email_reminder.html").render(kind=kind, **ctx),
    )
