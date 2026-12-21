from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Provider = Literal["vercel", "render"]


class DeployConnectionIn(BaseModel):
    token: str = Field(min_length=8, max_length=500)
    team_id: str | None = Field(default=None, max_length=100, description="Équipe Vercel")

    @field_validator("token")
    @classmethod
    def strip_token(cls, value: str) -> str:
        return value.strip()

    @field_validator("team_id")
    @classmethod
    def clean_team(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class ProviderState(BaseModel):
    provider: Provider
    connected: bool
    account: str | None = None
    team_id: str | None = None
    error: str | None = Field(default=None, description="Le service n'a pas répondu")


class DeployOut(BaseModel):
    provider: Provider
    id: str
    project: str
    status: Literal["ready", "building", "failed", "canceled"]
    created_at: datetime
    url: str | None = None
    logs_url: str | None = None
    branch: str | None = None
    commit_sha: str | None = None
    commit_message: str | None = None
    production: bool = True


class DeploysOut(BaseModel):
    configured: bool = Field(description="Le serveur a une clé de chiffrement pour les tokens")
    providers: list[ProviderState]
    deploys: list[DeployOut]
