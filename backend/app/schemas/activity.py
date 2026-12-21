from datetime import date, datetime

from pydantic import BaseModel, Field


class GitHubState(BaseModel):
    configured: bool
    connected: bool
    login: str | None = None
    error: str | None = Field(
        default=None, description="GitHub n'a pas répondu (le reste s'affiche)"
    )


class ActivityCommit(BaseModel):
    sha: str
    message: str
    url: str
    authored_at: datetime
    branch: str


class ActivityPull(BaseModel):
    repo: str
    number: int
    title: str
    url: str
    created_at: datetime
    updated_at: datetime
    merged_at: datetime | None = None
    draft: bool = False
    comments: int = 0
    author: str = ""


class RepoDayOut(BaseModel):
    day: date
    minutes: int
    commits: list[ActivityCommit]


class RepoActivity(BaseModel):
    repo: str
    minutes: int = Field(description="Temps estimé d'après les commits")
    commits_count: int
    days: list[RepoDayOut]
    pulls_opened: list[ActivityPull]
    pulls_merged: list[ActivityPull]


class DayTotalOut(BaseModel):
    day: date
    commits: int
    minutes: int


class DoneTask(BaseModel):
    id: str
    title: str
    completed_at: datetime
    board: str | None = Field(default=None, description="Nom du client ou du projet perso")


class ActivityOut(BaseModel):
    since: date
    until: date
    github: GitHubState
    total_minutes: int
    commits_count: int
    repos: list[RepoActivity]
    days: list[DayTotalOut]
    tasks_done: list[DoneTask]


class ReviewPull(ActivityPull):
    stale: bool = Field(description="Sans mouvement depuis plus de 3 jours")
    review: str | None = Field(
        default=None, description="approved, changes_requested ou None (mes PR uniquement)"
    )


class ReviewsOut(BaseModel):
    github: GitHubState
    to_review: list[ReviewPull]
    mine: list[ReviewPull]
