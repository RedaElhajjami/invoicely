from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

# freelancer : tout ; student / team : sans factures ni clients
AccountMode = Literal["freelancer", "student", "team"]


class ProfileOut(BaseModel):
    id: UUID
    full_name: str | None = None
    company: str | None = None
    address: str | None = None
    logo_url: str | None = None
    currency: str = "EUR"
    hourly_rate: int = Field(default=0, description="Taux horaire en centimes")
    account_mode: AccountMode = "freelancer"


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=200)
    company: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=500)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    hourly_rate: int | None = Field(default=None, ge=0, le=100_000_00)
    account_mode: AccountMode | None = None

    @field_validator("currency")
    @classmethod
    def upper_currency(cls, value: str | None) -> str | None:
        return value.upper() if value else value
