import re
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

TaskStatus = Literal["todo", "in_progress", "done"]

GITHUB_LINK = re.compile(r"^https://github\.com/[\w.-]+/[\w.-]+/(issues|pull)/\d+$")


def _clean_link(value: str | None) -> str | None:
    if value is None or not value.strip():
        return None
    value = value.strip()
    if not GITHUB_LINK.match(value):
        raise ValueError("Lien attendu : https://github.com/proprietaire/depot/issues/12")
    return value


class TaskCreate(BaseModel):
    client_id: UUID
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    status: TaskStatus = "todo"
    github_issue_url: str | None = None

    _link = field_validator("github_issue_url")(lambda cls, v: _clean_link(v))


class TaskUpdate(BaseModel):
    """Modification du contenu. Pour changer de colonne ou d'ordre : POST /tasks/{id}/move."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    github_issue_url: str | None = None

    _link = field_validator("github_issue_url")(lambda cls, v: _clean_link(v))


class TaskMove(BaseModel):
    status: TaskStatus
    index: int = Field(ge=0, description="Place dans la colonne d'arrivée (0 = en haut)")


class TaskOut(BaseModel):
    id: UUID
    client_id: UUID
    title: str
    description: str | None = None
    status: TaskStatus
    position: int
    github_issue_url: str | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
