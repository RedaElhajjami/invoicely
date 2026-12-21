"""Routes publiques : le client du freelancer consulte sa facture via un lien, sans compte."""

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.schemas.invoice import PublicInvoiceOut
from app.services.invoices import PublicInvoiceRepository, get_public_repo
from app.services.payments import (
    PaymentProviderError,
    PaymentRepository,
    PaymentsDisabledError,
    StripeGateway,
    get_payment_repo,
    get_stripe,
)
from app.services.pdf import render_invoice_pdf

router = APIRouter(prefix="/public/invoices", tags=["public"])


def _get_or_404(repo: PublicInvoiceRepository, token: str) -> dict:
    # Le token fait 48 caractères hexadécimaux : on rejette tout de suite le reste
    if len(token) != 48 or not all(c in "0123456789abcdef" for c in token):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Facture introuvable")
    invoice = repo.get_by_token(token)
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Facture introuvable")
    return invoice


@router.get("/{token}", response_model=PublicInvoiceOut)
def get_public_invoice(token: str, repo: PublicInvoiceRepository = Depends(get_public_repo)):
    invoice = _get_or_404(repo, token)
    return {**invoice, "issuer": repo.get_profile(invoice["owner_id"]) or {}}


@router.get("/{token}/pdf", response_class=Response)
def get_public_invoice_pdf(token: str, repo: PublicInvoiceRepository = Depends(get_public_repo)):
    invoice = _get_or_404(repo, token)
    pdf = render_invoice_pdf(invoice, repo.get_profile(invoice["owner_id"]))
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{invoice["number"]}.pdf"'},
    )


@router.post("/{token}/checkout")
def create_checkout(
    token: str,
    repo: PublicInvoiceRepository = Depends(get_public_repo),
    gateway: StripeGateway = Depends(get_stripe),
    payments: PaymentRepository = Depends(get_payment_repo),
) -> dict[str, str]:
    invoice = _get_or_404(repo, token)
    if invoice["status"] not in {"sent", "overdue"}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette facture ne peut pas être payée")
    try:
        session_id, url = gateway.create_checkout_session(invoice, token)
    except PaymentsDisabledError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Le paiement en ligne n'est pas configuré"
        ) from None
    except PaymentProviderError as exc:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, f"Stripe a refusé le paiement : {exc}"
        ) from None
    payments.save_checkout_session(invoice["id"], session_id)
    return {"url": url}
