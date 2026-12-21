from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


def _clean_name(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Le nom du projet est obligatoire")
    return value


class ProjectIn(BaseModel):
    """Projet perso (sans client) : « Projet de fin d'études », « Stage », « Side project »…"""

    name: str = Field(min_length=1, max_length=80)

    _name = field_validator("name")(lambda cls, v: _clean_name(v))


class ProjectOut(BaseModel):
    id: UUID
    name: str
    created_at: datetime
