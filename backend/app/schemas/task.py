import re
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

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
    """Une tâche va dans le tableau d'un client OU d'un projet perso (exactement un des deux)."""

    client_id: UUID | None = None
    project_id: UUID | None = None
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    status: TaskStatus = "todo"
    github_issue_url: str | None = None

    _link = field_validator("github_issue_url")(lambda cls, v: _clean_link(v))

    @model_validator(mode="after")
    def one_board(self) -> "TaskCreate":
        if (self.client_id is None) == (self.project_id is None):
            raise ValueError("Indique client_id ou project_id (un seul des deux)")
        return self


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
    client_id: UUID | None = None
    project_id: UUID | None = None
    title: str
    description: str | None = None
    status: TaskStatus
    position: int
    github_issue_url: str | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
