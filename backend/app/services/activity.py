"""Activité d'un dev sur GitHub (tous dépôts confondus) et PR qui attendent une revue.

Comment on retrouve le travail d'une période :
1. L'activité récente du compte (`/users/{login}/events`) donne les dépôts et les branches
   où l'utilisateur a poussé du code. Depuis fin 2025, GitHub n'y met plus la liste des
   commits : on ne garde donc que le couple (dépôt, branche).
2. Pour chaque branche, on lit ses commits sur la période. Les commits faits hier mais poussés
   ce matin sont bien comptés : on garde tous les pushs faits depuis le début de la période.
   Les dépôts poussés sur la période (`/user/repos`) complètent la liste avec leur branche
   principale : le flux d'activité de GitHub peut avoir plusieurs heures de retard.
3. On garde les commits de l'utilisateur : ceux reliés à son compte GitHub, et aussi ceux
   faits avec un email que GitHub ne connaît pas (non ajouté dans Settings > Emails), reconnus
   à leur nom ou à leur email. Sans ça, `?author=login` ne les renvoie pas du tout.
4. La recherche GitHub donne les PR ouvertes ou fusionnées sur la période.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, tzinfo
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.services.github import GitHubApi, GitHubError, GitHubNotFoundError, _parse_date
from app.services.timesheet import WorkCommit, commit_minutes

Row = dict[str, Any]

MAX_EVENT_PAGES = 3  # GitHub ne garde que 300 événements (90 jours au plus)
MAX_BRANCHES = 20  # limite le nombre d'appels à GitHub par page
BRANCH_PREFIX = "refs/heads/"


@dataclass(frozen=True)
class RepoCommit(WorkCommit):
    repo: str = ""
    branch: str = ""


@dataclass(frozen=True)
class Pull:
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


@dataclass
class Activity:
    commits: list[RepoCommit] = field(default_factory=list)
    pulls_opened: list[Pull] = field(default_factory=list)
    pulls_merged: list[Pull] = field(default_factory=list)


def zone_or_utc(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def day_start(day: date, tz: tzinfo) -> datetime:
    return datetime.combine(day, time.min, tz)


# ---------- Lecture de GitHub ----------


def pushed_branches(events: list[Row], since: datetime) -> list[tuple[str, str]]:
    """(dépôt, branche) où l'utilisateur a poussé depuis `since`, du plus récent au plus ancien."""
    seen: list[tuple[str, str]] = []
    for event in events:
        if event.get("type") != "PushEvent" or _parse_date(event["created_at"]) < since:
            continue
        ref = (event.get("payload") or {}).get("ref") or ""
        if not ref.startswith(BRANCH_PREFIX):
            continue  # tags
        key = (event["repo"]["name"], ref[len(BRANCH_PREFIX) :])
        if key not in seen:
            seen.append(key)
    return seen[:MAX_BRANCHES]


def pushed_repos(repos: list[Row], since: datetime) -> list[tuple[str, str]]:
    """(dépôt, branche principale) des dépôts poussés depuis `since`."""
    found: list[tuple[str, str]] = []
    for repo in repos:
        pushed = repo.get("pushed_at")
        if pushed and _parse_date(pushed) >= since and repo.get("full_name"):
            found.append((repo["full_name"], repo.get("default_branch") or "main"))
    return found


@dataclass
class Identity:
    """Ce qui permet de reconnaître les commits de l'utilisateur."""

    login: str
    names: set[str] = field(default_factory=set)
    emails: set[str] = field(default_factory=set)

    def owns(self, commit: Row) -> bool:
        linked = (commit.get("author") or {}).get("login")
        if linked:
            return str(linked).lower() == self.login.lower()
        # Email inconnu de GitHub : on compare le nom et l'email écrits dans le commit
        author = (commit.get("commit") or {}).get("author") or {}
        name = str(author.get("name") or "").strip().lower()
        email = str(author.get("email") or "").strip().lower()
        return (bool(email) and email in self.emails) or (bool(name) and name in self.names)

    def learn(self, commit: Row) -> None:
        """Un commit relié au compte donne un email de plus à reconnaître."""
        if (commit.get("author") or {}).get("login", "").lower() == self.login.lower():
            email = ((commit.get("commit") or {}).get("author") or {}).get("email")
            if email:
                self.emails.add(str(email).lower())


def user_identity(api: GitHubApi, token: str, login: str) -> Identity:
    identity = Identity(login=login, names={login.lower()})
    identity.emails.add(f"{login.lower()}@users.noreply.github.com")
    try:
        user = api.get_user(token)
    except GitHubError:
        return identity
    if user.get("name"):
        identity.names.add(str(user["name"]).strip().lower())
    if user.get("email"):
        identity.emails.add(str(user["email"]).lower())
    if user.get("id"):
        identity.emails.add(f"{user['id']}+{login.lower()}@users.noreply.github.com")
    return identity


def recent_events(api: GitHubApi, token: str, login: str, since: datetime) -> list[Row]:
    events: list[Row] = []
    for page in range(1, MAX_EVENT_PAGES + 1):
        batch = api.list_user_events(token, login, page)
        events.extend(batch)
        if len(batch) < 100 or _parse_date(batch[-1]["created_at"]) < since:
            break
    return events


def _to_repo_commit(repo: str, branch: str, commit: Row) -> RepoCommit:
    lines = (commit["commit"].get("message") or "").splitlines()
    return RepoCommit(
        sha=commit["sha"],
        message=lines[0].strip() if lines else "",
        authored_at=_parse_date(commit["commit"]["author"]["date"]),
        url=commit.get("html_url", ""),
        repo=repo,
        branch=branch,
    )


def _repo_of(item: Row) -> str:
    # "https://api.github.com/repos/proprio/depot" -> "proprio/depot"
    return "/".join(str(item.get("repository_url", "")).rstrip("/").split("/")[-2:])


def to_pull(item: Row) -> Pull:
    merged = (item.get("pull_request") or {}).get("merged_at")
    return Pull(
        repo=_repo_of(item),
        number=item["number"],
        title=item["title"],
        url=item["html_url"],
        created_at=_parse_date(item["created_at"]),
        updated_at=_parse_date(item.get("updated_at") or item["created_at"]),
        merged_at=_parse_date(merged) if merged else None,
        draft=bool(item.get("draft")),
        comments=int(item.get("comments") or 0),
        author=str((item.get("user") or {}).get("login", "")),
    )


def collect_activity(
    api: GitHubApi, token: str, login: str, since: datetime, until: datetime
) -> Activity:
    """Commits et PR de `login` entre `since` (inclus) et `until` (exclu), tous dépôts confondus."""
    activity = Activity()
    seen: set[str] = set()
    identity = user_identity(api, token, login)

    branches = pushed_branches(recent_events(api, token, login, since), since)
    try:
        extra = pushed_repos(api.list_repos(token), since)
    except GitHubError:
        extra = []
    for key in extra:
        if key not in branches and len(branches) < MAX_BRANCHES:
            branches.append(key)

    found: list[tuple[str, str, Row]] = []
    for repo, branch in branches:
        try:
            commits = api.list_commits(token, repo, None, since, until, branch=branch)
        except GitHubNotFoundError:
            continue  # branche supprimée après fusion, ou dépôt devenu inaccessible
        for commit in commits:
            identity.learn(commit)
            found.append((repo, branch, commit))

    for repo, branch, commit in found:
        if commit["sha"] in seen or len(commit.get("parents") or []) > 1:
            continue  # déjà vu sur une autre branche, ou commit de fusion
        if not identity.owns(commit):
            continue  # commit d'une autre personne sur la même branche
        work = _to_repo_commit(repo, branch, commit)
        if since <= work.authored_at < until:
            seen.add(work.sha)
            activity.commits.append(work)

    query = f"author:{login} updated:>={since.date().isoformat()}"
    for pull in map(to_pull, api.search_pulls(token, query)):
        if since <= pull.created_at < until:
            activity.pulls_opened.append(pull)
        if pull.merged_at and since <= pull.merged_at < until:
            activity.pulls_merged.append(pull)

    activity.commits.sort(key=lambda c: c.authored_at)
    return activity


# ---------- Regroupement par projet (dépôt) et par jour ----------


@dataclass
class RepoDay:
    day: date
    minutes: int = 0
    commits: list[RepoCommit] = field(default_factory=list)


@dataclass
class RepoSummary:
    repo: str
    minutes: int = 0
    commits_count: int = 0
    days: list[RepoDay] = field(default_factory=list)
    pulls_opened: list[Pull] = field(default_factory=list)
    pulls_merged: list[Pull] = field(default_factory=list)


@dataclass
class DayTotal:
    day: date
    commits: int = 0
    minutes: int = 0


def summarize(
    activity: Activity, tz: tzinfo, first_day: date, last_day: date
) -> tuple[list[RepoSummary], list[DayTotal]]:
    """Regroupe l'activité par dépôt (le plus de temps en premier) puis par jour (le plus récent
    en premier), et donne le total de chaque jour de la période (pour la frise)."""
    repos: dict[str, RepoSummary] = {}
    repo_days: dict[str, dict[date, RepoDay]] = defaultdict(dict)
    count = (last_day - first_day).days + 1
    totals = {
        first_day + timedelta(days=i): DayTotal(first_day + timedelta(days=i)) for i in range(count)
    }

    def repo(name: str) -> RepoSummary:
        return repos.setdefault(name, RepoSummary(repo=name))

    # Temps calculé sur tous les commits ensemble : une session de travail peut passer
    # d'un dépôt à l'autre sans compter deux fois le même temps
    for commit, minutes in commit_minutes(list(activity.commits)):
        assert isinstance(commit, RepoCommit)
        day = commit.authored_at.astimezone(tz).date()
        summary = repo(commit.repo)
        summary.minutes += minutes
        summary.commits_count += 1
        bucket = repo_days[commit.repo].setdefault(day, RepoDay(day))
        bucket.minutes += minutes
        bucket.commits.append(commit)
        if day in totals:
            totals[day].commits += 1
            totals[day].minutes += minutes

    for pull in activity.pulls_opened:
        repo(pull.repo).pulls_opened.append(pull)
    for pull in activity.pulls_merged:
        repo(pull.repo).pulls_merged.append(pull)

    for name, summary in repos.items():
        summary.days = sorted(repo_days[name].values(), key=lambda d: d.day, reverse=True)
        for bucket in summary.days:
            bucket.commits.sort(key=lambda c: c.authored_at, reverse=True)

    ordered = sorted(
        repos.values(),
        key=lambda r: (-r.minutes, -(len(r.pulls_opened) + len(r.pulls_merged)), r.repo),
    )
    return ordered, list(totals.values())


# ---------- Revues de PR ----------

STALE_AFTER = timedelta(days=3)  # une PR sans mouvement depuis 3 jours « traîne »


@dataclass
class ReviewQueue:
    to_review: list[Pull]  # quelqu'un attend ma revue
    mine: list[Pull]  # mes PR ouvertes, la plus ancienne en premier
    approved: set[str]  # url des PR approuvées
    changes_requested: set[str]  # url des PR où on m'a demandé des changements


def collect_reviews(api: GitHubApi, token: str, login: str) -> ReviewQueue:
    base = "is:open archived:false"
    to_review = [to_pull(i) for i in api.search_pulls(token, f"{base} review-requested:{login}")]
    mine = [to_pull(i) for i in api.search_pulls(token, f"{base} author:{login}")]
    approved = {
        i["html_url"] for i in api.search_pulls(token, f"{base} author:{login} review:approved")
    }
    changes = {
        i["html_url"]
        for i in api.search_pulls(token, f"{base} author:{login} review:changes_requested")
    }
    return ReviewQueue(
        to_review=sorted(to_review, key=lambda p: p.created_at),
        mine=sorted(mine, key=lambda p: p.created_at),
        approved=approved,
        changes_requested=changes,
    )


def is_stale(pull: Pull, now: datetime) -> bool:
    return not pull.draft and now - pull.updated_at > STALE_AFTER
