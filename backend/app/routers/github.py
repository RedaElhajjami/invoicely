"""Connexion GitHub (OAuth) et lignes de facture proposées à partir des commits."""

from datetime import date, datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from cryptography.fernet import InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.schemas.github import (
    AuthorizeUrl,
    GitHubIssue,
    GitHubRepo,
    GitHubStatus,
    OAuthCallback,
    TimeSuggestions,
)
from app.services.github import (
    REPO_PATTERN,
    GitHubApi,
    GitHubAuthError,
    GitHubConnectionRepository,
    GitHubError,
    GitHubNotFoundError,
    TokenCrypto,
    authorize_url,
    collect_work_commits,
    get_github_api,
    get_github_repo,
)
from app.services.profiles import ProfileRepository, get_profile_repo
from app.services.timesheet import suggest_lines

router = APIRouter(prefix="/github", tags=["github"])

MAX_PERIOD_DAYS = 31


def is_configured() -> bool:
    return bool(
        settings.github_client_id and settings.github_client_secret and settings.github_token_key
    )


def get_crypto() -> TokenCrypto:
    if not is_configured():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "La connexion GitHub n'est pas configurée"
        )
    try:
        return TokenCrypto(settings.github_token_key)
    except ValueError:
        # Clé mal copiée dans le .env : erreur claire plutôt qu'un plantage (500)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "GITHUB_TOKEN_KEY invalide : génère une clé Fernet (voir .env.example)",
        ) from None


def _user_token(
    user: CurrentUser,
    repo: GitHubConnectionRepository,
    crypto: TokenCrypto,
) -> tuple[str, str]:
    """Renvoie (token, login) de l'utilisateur, ou une erreur 409 s'il n'a pas connecté GitHub."""
    connection = repo.get(user.id)
    if connection is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "GitHub n'est pas connecté")
    try:
        return crypto.decrypt(connection["access_token"]), connection["github_login"]
    except InvalidToken:
        repo.delete(user.id)
        raise HTTPException(
            status.HTTP_409_CONFLICT, "La connexion GitHub a expiré, reconnecte ton compte"
        ) from None


def _github_failure(exc: GitHubError, user: CurrentUser, repo: GitHubConnectionRepository):
    if isinstance(exc, GitHubAuthError):
        repo.delete(user.id)  # token révoqué côté GitHub : on oublie la connexion
        return HTTPException(
            status.HTTP_409_CONFLICT, "GitHub a refusé l'accès, reconnecte ton compte"
        )
    if isinstance(exc, GitHubNotFoundError):
        return HTTPException(status.HTTP_404_NOT_FOUND, "Dépôt introuvable sur GitHub")
    return HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc))


@router.get("/status", response_model=GitHubStatus)
def github_status(
    user: CurrentUser = Depends(get_current_user),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
):
    if not is_configured():
        return GitHubStatus(configured=False, connected=False)
    connection = repo.get(user.id)
    return GitHubStatus(
        configured=True,
        connected=connection is not None,
        login=connection["github_login"] if connection else None,
    )


@router.get("/authorize", response_model=AuthorizeUrl)
def github_authorize(
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
):
    """URL de la page GitHub « Autoriser Invoicely ». Le front y redirige le navigateur."""
    return AuthorizeUrl(url=authorize_url(crypto.make_state(user.id)))


@router.post("/callback", response_model=GitHubStatus)
def github_callback(
    payload: OAuthCallback,
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
    api: GitHubApi = Depends(get_github_api),
):
    """Retour de GitHub : vérifie le state, échange le code contre un token et le stocke chiffré."""
    if not crypto.check_state(payload.state, user.id):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Lien de connexion invalide ou expiré, recommence"
        )
    try:
        token, scope = api.exchange_code(payload.code)
        login = api.get_user(token)["login"]
    except GitHubAuthError:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "GitHub a refusé la connexion, recommence"
        ) from None
    except GitHubError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from None
    repo.save(user.id, login, crypto.encrypt(token), scope)
    return GitHubStatus(configured=True, connected=True, login=login)


@router.delete("/connection", status_code=status.HTTP_204_NO_CONTENT)
def github_disconnect(
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
    api: GitHubApi = Depends(get_github_api),
):
    connection = repo.get(user.id)
    if connection is not None:
        try:
            api.revoke(crypto.decrypt(connection["access_token"]))
        except InvalidToken:
            pass
        repo.delete(user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/repos", response_model=list[GitHubRepo])
def github_repos(
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
    api: GitHubApi = Depends(get_github_api),
):
    token, _ = _user_token(user, repo, crypto)
    try:
        return api.list_repos(token)
    except GitHubError as exc:
        raise _github_failure(exc, user, repo) from None


@router.get("/issues", response_model=list[GitHubIssue])
def github_issues(
    repo_name: str = Query(alias="repo", description="propriétaire/dépôt"),
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
    api: GitHubApi = Depends(get_github_api),
):
    """Issues ouvertes d'un dépôt, pour les ajouter au tableau Kanban d'un client."""
    if not REPO_PATTERN.match(repo_name):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Dépôt invalide (propriétaire/dépôt)")
    token, _ = _user_token(user, repo, crypto)
    try:
        return api.list_open_issues(token, repo_name)
    except GitHubError as exc:
        raise _github_failure(exc, user, repo) from None


def _zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


@router.get("/suggestions", response_model=TimeSuggestions)
def github_suggestions(
    repo_name: str = Query(alias="repo", max_length=200),
    since: date = Query(),
    until: date = Query(description="Dernier jour inclus"),
    tz: str = Query(default="UTC", max_length=64, description="Fuseau du navigateur"),
    user: CurrentUser = Depends(get_current_user),
    crypto: TokenCrypto = Depends(get_crypto),
    repo: GitHubConnectionRepository = Depends(get_github_repo),
    profiles: ProfileRepository = Depends(get_profile_repo),
    api: GitHubApi = Depends(get_github_api),
):
    """Lignes de facture proposées pour les commits de l'utilisateur sur la période."""
    if not REPO_PATTERN.match(repo_name):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Nom de dépôt invalide")
    if until < since:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "La date de fin doit être après le début"
        )
    if (until - since).days >= MAX_PERIOD_DAYS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Période trop longue (maximum {MAX_PERIOD_DAYS} jours)",
        )

    zone = _zone(tz)
    start = datetime.combine(since, time.min, zone)
    end = datetime.combine(until + timedelta(days=1), time.min, zone)

    token, login = _user_token(user, repo, crypto)
    try:
        commits = collect_work_commits(api, token, repo_name, login, start, end)
    except GitHubError as exc:
        raise _github_failure(exc, user, repo) from None

    items = suggest_lines(commits, zone)
    profile = profiles.get(user.id) or {}
    return TimeSuggestions(
        repo=repo_name,
        login=login,
        since=since,
        until=until,
        hourly_rate=profile.get("hourly_rate") or 0,
        total_hours=sum((s.hours for s in items), Decimal("0")),
        items=[
            {
                "description": s.description,
                "hours": s.hours,
                "minutes": s.minutes,
                "pr_url": s.pr_url,
                "commits": [
                    {
                        "sha": c.sha,
                        "message": c.message,
                        "authored_at": c.authored_at,
                        "url": c.url,
                    }
                    for c in s.commits
                ],
            }
            for s in items
        ],
    )
