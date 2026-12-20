from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class GitHubStatus(BaseModel):
    configured: bool  # le serveur a-t-il les clés de l'OAuth App ?
    connected: bool
    login: str | None = None


class AuthorizeUrl(BaseModel):
    url: str


class OAuthCallback(BaseModel):
    code: str = Field(min_length=1, max_length=200)
    state: str = Field(min_length=1, max_length=500)


class GitHubRepo(BaseModel):
    full_name: str
    private: bool
    pushed_at: datetime | None = None


class SuggestedCommit(BaseModel):
    sha: str
    message: str
    authored_at: datetime
    url: str


class TimeSuggestion(BaseModel):
    description: str
    hours: Decimal = Field(description="Heures arrondies au quart d'heure")
    minutes: int = Field(description="Temps estimé avant arrondi")
    pr_url: str | None = None
    commits: list[SuggestedCommit]


class TimeSuggestions(BaseModel):
    repo: str
    login: str
    since: date
    until: date
    hourly_rate: int = Field(description="Taux horaire du profil, en centimes")
    total_hours: Decimal
    items: list[TimeSuggestion]


class GitHubIssue(BaseModel):
    number: int
    title: str
    html_url: str
    updated_at: datetime | None = None
