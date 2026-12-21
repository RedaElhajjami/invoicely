from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

MonitorStatus = Literal["unknown", "up", "down"]


def _clean_url(value: str) -> str:
    value = value.strip()
    if not value.lower().startswith(("http://", "https://")):
        raise ValueError("L'adresse doit commencer par http:// ou https://")
    if " " in value:
        raise ValueError("L'adresse ne doit pas contenir d'espace")
    return value


class MonitorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    url: str = Field(min_length=10, max_length=500)
    client_id: UUID | None = None

    @field_validator("url")
    @classmethod
    def check_url(cls, value: str) -> str:
        return _clean_url(value)


class MonitorUpdate(BaseModel):
    """Modification partielle. is_active=False met la surveillance en pause."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    url: str | None = Field(default=None, min_length=10, max_length=500)
    client_id: UUID | None = None
    is_active: bool | None = None

    @field_validator("url")
    @classmethod
    def check_url(cls, value: str | None) -> str | None:
        return None if value is None else _clean_url(value)


class CheckOut(BaseModel):
    checked_at: datetime
    is_up: bool
    status_code: int | None = None
    response_ms: int | None = None
    error: str | None = None


class MonitorClient(BaseModel):
    id: UUID
    name: str


class MonitorOut(BaseModel):
    id: UUID
    name: str
    url: str
    client: MonitorClient | None = None
    is_active: bool
    status: MonitorStatus
    last_checked_at: datetime | None = None
    last_status_code: int | None = None
    last_response_ms: int | None = None
    last_error: str | None = None
    status_changed_at: datetime | None = None
    created_at: datetime
    # Les dernières vérifications (la plus récente en premier) et le % en ligne sur celles-ci
    recent_checks: list[CheckOut] = []
    uptime_percent: float | None = None
