from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Self
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator


class InvoiceStatus(StrEnum):
    draft = "draft"
    sent = "sent"
    paid = "paid"
    overdue = "overdue"
    cancelled = "cancelled"


class InvoiceItemIn(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    quantity: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    unit_price: int = Field(ge=0, description="Prix unitaire en centimes")


class InvoiceItemOut(InvoiceItemIn):
    id: UUID
    amount: int
    position: int


class _InvoiceFields(BaseModel):
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    tax_rate: int = Field(default=0, ge=0, le=10000, description="Points de base : 2000 = 20 %")
    discount: int = Field(default=0, ge=0, description="Remise en centimes")

    @field_validator("currency")
    @classmethod
    def upper_currency(cls, value: str) -> str:
        return value.upper()


class InvoiceCreate(_InvoiceFields):
    client_id: UUID
    issue_date: date = Field(default_factory=date.today)
    due_date: date
    items: list[InvoiceItemIn] = Field(min_length=1)

    @model_validator(mode="after")
    def check_dates(self) -> Self:
        if self.due_date < self.issue_date:
            raise ValueError("La date d'échéance doit être après la date d'émission")
        return self


class InvoiceUpdate(BaseModel):
    """Modification d'un brouillon. Si `items` est fourni, il remplace toutes les lignes."""

    client_id: UUID | None = None
    issue_date: date | None = None
    due_date: date | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    tax_rate: int | None = Field(default=None, ge=0, le=10000)
    discount: int | None = Field(default=None, ge=0)
    items: list[InvoiceItemIn] | None = Field(default=None, min_length=1)


class ClientSummary(BaseModel):
    id: UUID
    name: str
    email: str


class InvoiceSummary(BaseModel):
    id: UUID
    number: str
    status: InvoiceStatus
    issue_date: date
    due_date: date
    currency: str
    total: int
    paid_at: datetime | None = None
    created_at: datetime
    client: ClientSummary | None = None


class InvoiceOut(InvoiceSummary):
    client_id: UUID
    subtotal: int
    tax_rate: int
    discount: int
    public_token: str
    items: list[InvoiceItemOut] = []


class PublicClient(BaseModel):
    name: str
    company: str | None = None


class Issuer(BaseModel):
    full_name: str | None = None
    company: str | None = None
    address: str | None = None
    logo_url: str | None = None


class PublicItem(BaseModel):
    description: str
    quantity: Decimal
    unit_price: int
    amount: int


class PublicInvoiceOut(BaseModel):
    """Ce que voit le client du freelancer, sans compte : aucun identifiant interne."""

    number: str
    status: InvoiceStatus
    issue_date: date
    due_date: date
    currency: str
    subtotal: int
    tax_rate: int
    discount: int
    total: int
    paid_at: datetime | None = None
    client: PublicClient | None = None
    issuer: Issuer
    items: list[PublicItem]


class CurrencyTotals(BaseModel):
    currency: str
    invoiced: int
    paid: int
    pending: int
    overdue: int


class MonthPaid(BaseModel):
    month: str  # "2026-12"
    paid: int  # centimes


class MonthlyRevenue(BaseModel):
    currency: str
    months: list[MonthPaid]  # 12 derniers mois, du plus ancien au plus récent


class DashboardStats(BaseModel):
    totals: list[CurrencyTotals]
    counts: dict[str, int]
    recent: list[InvoiceSummary]
    monthly: list[MonthlyRevenue] = []
