from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ClientBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    company: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=500)


class ClientCreate(ClientBase):
    """Données envoyées pour créer un client."""


class ClientUpdate(BaseModel):
    """Modification partielle : tous les champs sont optionnels."""

    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: EmailStr | None = None
    company: str | None = Field(default=None, max_length=200)
    address: str | None = Field(default=None, max_length=500)


class ClientOut(ClientBase):
    """Ce que l'API renvoie."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
