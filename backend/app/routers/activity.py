"""Ce que le dev a fait (commits, PR, tâches) et les PR qui attendent une revue."""

from dataclasses import asdict
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.routers.github import is_configured
from app.schemas.activity import ActivityOut, GitHubState, ReviewsOut
from app.services.activity import (
    Activity,
    ReviewQueue,
    collect_activity,
    collect_reviews,
    day_start,
    is_stale,
    summarize,
    zone_or_utc,
)
from app.services.github import (
    GitHubApi,
    GitHubAuthError,
    GitHubConnectionRepository,
    GitHubError,
    TokenCrypto,
    get_github_api,
    get_github_repo,
)
from app.services.tasks import TaskRepository, get_task_repo

router = APIRouter(prefix="/activity", tags=["activity"])

MAX_PERIOD_DAYS = 31


def _connect(
    user: CurrentUser, repo: GitHubConnectionRepository
) -> tuple[GitHubState, tuple[str, str] | None]:
    """État de la connexion GitHub, et (token, login) quand elle marche.

    Contrairement aux factures, ces pages s'affichent aussi sans GitHub : pas d'erreur 409.
    """
    if not is_configured():
        return GitHubState(configured=False, connected=False), None
    connection = repo.get(user.id)
    if connection is None:
        return GitHubState(configured=True, connected=False), None
    try:
        token = TokenCrypto(settings.github_token_key).decrypt(connection["access_token"])
    except Exception:  # clé changée ou token illisible : il faut reconnecter GitHub
        repo.delete(user.id)
        return GitHubState(configured=True, connected=False), None
    login = connection["github_login"]
    return GitHubState(configured=True, connected=True, login=login), (token, login)


def _failed(state: GitHubState, exc: GitHubError, user: CurrentUser, repo) -> GitHubState:
    if isinstance(exc, GitHubAuthError):
        repo.delete(user.id)  # token révoqué sur GitHub
        return GitHubState(configured=True, connected=False)
    return state.model_copy(update={"error": str(exc)})


def _pull(pull) -> dict:
    return asdict(pull)


@router.get("", response_model=ActivityOut)
def get_activity(
    since: date = Query(),
    until: date = Query(description="Dernier jour inclus"),
    tz: str = Query(default="UTC", max_length=64, description="Fuseau du navigateur"),
    user: CurrentUser = Depends(get_current_user),
    connections: GitHubConnectionRepository = Depends(get_github_repo),
    tasks: TaskRepository = Depends(get_task_repo),
    api: GitHubApi = Depends(get_github_api),
):
    """Commits par dépôt et par jour, PR ouvertes ou fusionnées, tâches terminées."""
    if until < since:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "La date de fin doit être après le début"
        )
    if (until - since).days >= MAX_PERIOD_DAYS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Période trop longue (maximum {MAX_PERIOD_DAYS} jours)",
        )

    zone = zone_or_utc(tz)
    start, end = day_start(since, zone), day_start(until + timedelta(days=1), zone)

    state, auth = _connect(user, connections)
    activity = Activity()
    if auth is not None:
        try:
            activity = collect_activity(api, auth[0], auth[1], start, end)
        except GitHubError as exc:
            state = _failed(state, exc, user, connections)

    repos, days = summarize(activity, zone, since, until)
    done = tasks.list_completed(start.isoformat(), end.isoformat())
    return ActivityOut(
        since=since,
        until=until,
        github=state,
        total_minutes=sum(r.minutes for r in repos),
        commits_count=len(activity.commits),
        repos=[
            {
                "repo": r.repo,
                "minutes": r.minutes,
                "commits_count": r.commits_count,
                "days": [
                    {
                        "day": d.day,
                        "minutes": d.minutes,
                        "commits": [
                            {
                                "sha": c.sha,
                                "message": c.message,
                                "url": c.url,
                                "authored_at": c.authored_at,
                                "branch": c.branch,
                            }
                            for c in d.commits
                        ],
                    }
                    for d in r.days
                ],
                "pulls_opened": [_pull(p) for p in r.pulls_opened],
                "pulls_merged": [_pull(p) for p in r.pulls_merged],
            }
            for r in repos
        ],
        days=[asdict(d) for d in days],
        tasks_done=[
            {
                "id": t["id"],
                "title": t["title"],
                "completed_at": t["completed_at"],
                "board": (t.get("client") or t.get("project") or {}).get("name"),
            }
            for t in done
        ],
    )


@router.get("/reviews", response_model=ReviewsOut)
def get_reviews(
    user: CurrentUser = Depends(get_current_user),
    connections: GitHubConnectionRepository = Depends(get_github_repo),
    api: GitHubApi = Depends(get_github_api),
):
    """PR où quelqu'un attend ma revue, et mes PR ouvertes (la plus ancienne en premier)."""
    state, auth = _connect(user, connections)
    queue = ReviewQueue(to_review=[], mine=[], approved=set(), changes_requested=set())
    if auth is not None:
        try:
            queue = collect_reviews(api, auth[0], auth[1])
        except GitHubError as exc:
            state = _failed(state, exc, user, connections)

    now = datetime.now(UTC)

    def review_of(url: str) -> str | None:
        if url in queue.changes_requested:
            return "changes_requested"
        return "approved" if url in queue.approved else None

    return ReviewsOut(
        github=state,
        to_review=[{**_pull(p), "stale": is_stale(p, now)} for p in queue.to_review],
        mine=[
            {**_pull(p), "stale": is_stale(p, now), "review": review_of(p.url)} for p in queue.mine
        ],
    )
