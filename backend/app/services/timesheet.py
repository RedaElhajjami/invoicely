"""Estimation du temps passé à partir des commits.

Principe (inspiré de « git-hours ») :
- on trie les commits par date ;
- deux commits espacés de moins de SESSION_GAP appartiennent à la même session de travail,
  et le temps entre les deux est compté pour le second ;
- le premier commit d'une session compte FIRST_COMMIT (le travail fait avant de commiter) ;
- les commits d'une même PR forment une ligne de facture, les autres sont regroupés par jour ;
- chaque ligne est arrondie au quart d'heure supérieur le plus proche (minimum 0,25 h).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, tzinfo
from decimal import Decimal

SESSION_GAP = timedelta(hours=2)
FIRST_COMMIT = timedelta(minutes=30)
MAX_DESCRIPTION = 200


@dataclass(frozen=True)
class WorkCommit:
    sha: str
    message: str  # première ligne du message
    authored_at: datetime  # toujours avec fuseau horaire
    url: str
    pr_number: int | None = None
    pr_title: str | None = None
    pr_url: str | None = None


@dataclass
class Suggestion:
    description: str
    minutes: int
    hours: Decimal
    commits: list[WorkCommit] = field(default_factory=list)
    pr_url: str | None = None


def commit_minutes(commits: list[WorkCommit]) -> list[tuple[WorkCommit, int]]:
    """Durée attribuée à chaque commit, en minutes, triée par date."""
    ordered = sorted(commits, key=lambda c: c.authored_at)
    result: list[tuple[WorkCommit, int]] = []
    previous: WorkCommit | None = None
    for commit in ordered:
        if previous is None or commit.authored_at - previous.authored_at > SESSION_GAP:
            duration = FIRST_COMMIT
        else:
            duration = commit.authored_at - previous.authored_at
        result.append((commit, int(duration.total_seconds() // 60)))
        previous = commit
    return result


def round_to_quarter(minutes: int) -> Decimal:
    """75 min -> 1.25 ; 80 min -> 1.25 ; 83 min -> 1.50 ; 0 min -> 0.25."""
    quarters = max(1, (minutes + 7) // 15)
    return (Decimal(quarters) / 4).quantize(Decimal("0.01"))


def _truncate(text: str, limit: int = MAX_DESCRIPTION) -> str:
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _day_description(day: date, commits: list[WorkCommit]) -> str:
    messages: list[str] = []
    for commit in commits:
        if commit.message and commit.message not in messages:
            messages.append(commit.message)
    return _truncate(f"Développement du {day:%d/%m/%Y} : " + " ; ".join(messages))


def suggest_lines(commits: list[WorkCommit], tz: tzinfo) -> list[Suggestion]:
    """Transforme des commits en lignes de facture proposées, dans l'ordre chronologique."""
    groups: dict[tuple[str, object], Suggestion] = {}
    day_commits: dict[date, list[WorkCommit]] = {}

    for commit, minutes in commit_minutes(commits):
        if commit.pr_number is not None:
            key: tuple[str, object] = ("pr", commit.pr_number)
            if key not in groups:
                title = commit.pr_title or commit.message
                groups[key] = Suggestion(
                    description=_truncate(f"{title} (#{commit.pr_number})"),
                    minutes=0,
                    hours=Decimal("0"),
                    pr_url=commit.pr_url,
                )
        else:
            day = commit.authored_at.astimezone(tz).date()
            key = ("day", day)
            day_commits.setdefault(day, []).append(commit)
            if key not in groups:
                groups[key] = Suggestion(description="", minutes=0, hours=Decimal("0"))
        groups[key].minutes += minutes
        groups[key].commits.append(commit)

    for (kind, value), suggestion in groups.items():
        if kind == "day" and isinstance(value, date):
            suggestion.description = _day_description(value, day_commits[value])
        suggestion.hours = round_to_quarter(suggestion.minutes)

    return list(groups.values())  # dict garde l'ordre d'insertion = ordre chronologique
