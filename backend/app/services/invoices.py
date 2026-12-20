from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import Depends
from postgrest.exceptions import APIError
from supabase import Client

from app.db import get_admin_db, get_db
from app.schemas.invoice import InvoiceItemIn
from app.services.money import compute_totals, line_amount

Row = dict[str, Any]

SUMMARY_COLUMNS = (
    "id, number, status, issue_date, due_date, currency, total, paid_at, created_at, "
    "client:clients(id, name, email)"
)
DETAIL_COLUMNS = "*, client:clients(id, name, email, company, address), items:invoice_items(*)"


class UnknownClientError(Exception):
    """Le client n'existe pas ou n'appartient pas à l'utilisateur."""


def build_items(items: list[InvoiceItemIn]) -> list[Row]:
    return [
        {
            "description": item.description,
            "quantity": str(item.quantity),
            "unit_price": item.unit_price,
            "amount": line_amount(item.quantity, item.unit_price),
            "position": index,
        }
        for index, item in enumerate(items)
    ]


def totals_fields(items: list[Row], tax_rate: int, discount: int) -> Row:
    totals = compute_totals([i["amount"] for i in items], tax_rate, discount)
    return {"subtotal": totals.subtotal, "total": totals.total}


class InvoiceRepository:
    def __init__(self, db: Client) -> None:
        self.db = db

    def list(self, status: str | None = None) -> list[Row]:
        query = self.db.table("invoices").select(SUMMARY_COLUMNS)
        if status:
            query = query.eq("status", status)
        return query.order("created_at", desc=True).execute().data

    def get(self, invoice_id: UUID) -> Row | None:
        res = (
            self.db.table("invoices")
            .select(DETAIL_COLUMNS)
            .eq("id", str(invoice_id))
            .limit(1)
            .execute()
        )
        if not res.data:
            return None
        row = res.data[0]
        row["items"] = sorted(row.get("items") or [], key=lambda i: i["position"])
        return row

    def get_profile(self, user_id: UUID) -> Row | None:
        res = self.db.table("profiles").select("*").eq("id", str(user_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def next_number(self) -> str:
        return self.db.rpc("next_invoice_number").execute().data

    def create(self, owner_id: UUID, invoice: Row, items: list[Row]) -> Row:
        row = {**invoice, "owner_id": str(owner_id), "number": self.next_number()}
        try:
            created = self.db.table("invoices").insert(row).execute().data[0]
        except APIError as exc:
            # 42501 = refusé par RLS (client d'un autre), 23503 = client inexistant
            if exc.code in {"42501", "23503"}:
                raise UnknownClientError from exc
            raise
        try:
            self._insert_items(created["id"], items)
        except Exception:
            # Pas de transaction via l'API REST : on annule à la main
            self.db.table("invoices").delete().eq("id", created["id"]).execute()
            raise
        return self.get(created["id"])  # type: ignore[return-value]

    def update(self, invoice_id: UUID, fields: Row, items: list[Row] | None) -> Row | None:
        if fields:
            try:
                self.db.table("invoices").update(fields).eq("id", str(invoice_id)).execute()
            except APIError as exc:
                if exc.code in {"42501", "23503"}:
                    raise UnknownClientError from exc
                raise
        if items is not None:
            self.db.table("invoice_items").delete().eq("invoice_id", str(invoice_id)).execute()
            self._insert_items(str(invoice_id), items)
        return self.get(invoice_id)

    def set_status(self, invoice_id: UUID, status: str) -> Row | None:
        self.db.table("invoices").update({"status": status}).eq("id", str(invoice_id)).execute()
        return self.get(invoice_id)

    def delete(self, invoice_id: UUID) -> bool:
        res = self.db.table("invoices").delete().eq("id", str(invoice_id)).execute()
        return bool(res.data)

    def _insert_items(self, invoice_id: str, items: list[Row]) -> None:
        rows = [{**item, "invoice_id": invoice_id} for item in items]
        self.db.table("invoice_items").insert(rows).execute()


def get_invoice_repo(db: Client = Depends(get_db)) -> InvoiceRepository:
    return InvoiceRepository(db)


class PublicInvoiceRepository:
    """Accès aux factures par leur token public, sans utilisateur connecté (clé secrète)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def get_by_token(self, token: str) -> Row | None:
        res = (
            self.db.table("invoices")
            .select(DETAIL_COLUMNS)
            .eq("public_token", token)
            .neq("status", "draft")  # un brouillon n'est jamais public
            .limit(1)
            .execute()
        )
        if not res.data:
            return None
        row = res.data[0]
        row["items"] = sorted(row.get("items") or [], key=lambda i: i["position"])
        return row

    def get_profile(self, user_id: str) -> Row | None:
        res = self.db.table("profiles").select("*").eq("id", user_id).limit(1).execute()
        return res.data[0] if res.data else None


def get_public_repo() -> PublicInvoiceRepository:
    return PublicInvoiceRepository(get_admin_db())
