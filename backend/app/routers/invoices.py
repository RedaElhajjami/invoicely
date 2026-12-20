from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.auth import CurrentUser, get_current_user
from app.schemas.invoice import (
    InvoiceCreate,
    InvoiceOut,
    InvoiceStatus,
    InvoiceSummary,
    InvoiceUpdate,
)
from app.services.emails import (
    EmailError,
    EmailSender,
    build_invoice_email,
    get_email_sender,
)
from app.services.invoices import (
    InvoiceRepository,
    UnknownClientError,
    build_items,
    get_invoice_repo,
    totals_fields,
)
from app.services.pdf import render_invoice_pdf

router = APIRouter(prefix="/invoices", tags=["invoices"])


def _get_or_404(repo: InvoiceRepository, invoice_id: UUID) -> dict:
    invoice = repo.get(invoice_id)
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Facture introuvable")
    return invoice


def _require_draft(invoice: dict) -> None:
    if invoice["status"] != InvoiceStatus.draft:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Seule une facture en brouillon peut être modifiée"
        )


@router.get("", response_model=list[InvoiceSummary])
def list_invoices(
    status_filter: InvoiceStatus | None = Query(default=None, alias="status"),
    repo: InvoiceRepository = Depends(get_invoice_repo),
):
    return repo.list(status_filter.value if status_filter else None)


@router.post("", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate,
    user: CurrentUser = Depends(get_current_user),
    repo: InvoiceRepository = Depends(get_invoice_repo),
):
    items = build_items(payload.items)
    try:
        totals = totals_fields(items, payload.tax_rate, payload.discount)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from None

    invoice = {
        **payload.model_dump(mode="json", exclude={"items"}),
        **totals,
        "status": InvoiceStatus.draft.value,
    }
    try:
        return repo.create(user.id, invoice, items)
    except UnknownClientError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Client introuvable") from None


@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: UUID, repo: InvoiceRepository = Depends(get_invoice_repo)):
    return _get_or_404(repo, invoice_id)


@router.get("/{invoice_id}/pdf", response_class=Response)
def get_invoice_pdf(
    invoice_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    repo: InvoiceRepository = Depends(get_invoice_repo),
):
    invoice = _get_or_404(repo, invoice_id)
    pdf = render_invoice_pdf(invoice, repo.get_profile(user.id))
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{invoice["number"]}.pdf"'},
    )


@router.post("/{invoice_id}/send", response_model=InvoiceOut)
def send_invoice(
    invoice_id: UUID,
    user: CurrentUser = Depends(get_current_user),
    repo: InvoiceRepository = Depends(get_invoice_repo),
    sender: EmailSender = Depends(get_email_sender),
):
    """Envoie la facture par email au client (avec le PDF) et la passe en « envoyée »."""
    invoice = _get_or_404(repo, invoice_id)
    if invoice["status"] not in {InvoiceStatus.draft, InvoiceStatus.sent, InvoiceStatus.overdue}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette facture ne peut pas être envoyée")
    try:
        sender.send(build_invoice_email(invoice, repo.get_profile(user.id)))
    except EmailError as exc:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, f"L'envoi de l'email a échoué (Resend : {exc})"
        ) from None
    except Exception:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "L'envoi de l'email a échoué") from None
    if invoice["status"] == InvoiceStatus.draft:
        return repo.set_status(invoice_id, InvoiceStatus.sent.value)
    return invoice


@router.patch("/{invoice_id}", response_model=InvoiceOut)
def update_invoice(
    invoice_id: UUID,
    payload: InvoiceUpdate,
    repo: InvoiceRepository = Depends(get_invoice_repo),
):
    current = _get_or_404(repo, invoice_id)
    _require_draft(current)

    fields = payload.model_dump(mode="json", exclude_unset=True, exclude={"items"})
    if "currency" in fields and fields["currency"]:
        fields["currency"] = fields["currency"].upper()

    issue = fields.get("issue_date", current["issue_date"])
    due = fields.get("due_date", current["due_date"])
    if str(due) < str(issue):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "La date d'échéance doit être après la date d'émission",
        )

    items = build_items(payload.items) if payload.items is not None else None
    amounts_source = items if items is not None else current["items"]
    try:
        fields |= totals_fields(
            amounts_source,
            fields.get("tax_rate", current["tax_rate"]),
            fields.get("discount", current["discount"]),
        )
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from None

    try:
        return repo.update(invoice_id, fields, items)
    except UnknownClientError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Client introuvable") from None


@router.post("/{invoice_id}/cancel", response_model=InvoiceOut)
def cancel_invoice(invoice_id: UUID, repo: InvoiceRepository = Depends(get_invoice_repo)):
    current = _get_or_404(repo, invoice_id)
    if current["status"] in {InvoiceStatus.paid, InvoiceStatus.cancelled}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette facture ne peut pas être annulée")
    return repo.set_status(invoice_id, InvoiceStatus.cancelled.value)


@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(invoice_id: UUID, repo: InvoiceRepository = Depends(get_invoice_repo)):
    current = _get_or_404(repo, invoice_id)
    if current["status"] != InvoiceStatus.draft:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Seul un brouillon peut être supprimé (annule plutôt la facture)",
        )
    repo.delete(invoice_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
