"""Déploiements Vercel / Render : connecter un compte, voir le dernier déploiement par projet."""

from dataclasses import asdict
from typing import get_args

from cryptography.fernet import InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.schemas.deploy import DeployConnectionIn, DeploysOut, Provider, ProviderState
from app.services.deploys import (
    DeployAuthError,
    DeployConnectionRepository,
    DeployError,
    ProviderApi,
    fetch_deploys,
    get_deploy_repo,
    get_provider_api,
    sort_deploys,
)
from app.services.github import TokenCrypto

router = APIRouter(prefix="/deploys", tags=["deploys"])

PROVIDERS: tuple[Provider, ...] = get_args(Provider)


def get_token_crypto() -> TokenCrypto | None:
    """La même clé Fernet que pour GitHub chiffre les tokens Vercel et Render."""
    if not settings.github_token_key:
        return None
    try:
        return TokenCrypto(settings.github_token_key)
    except ValueError:
        return None


def _require(crypto: TokenCrypto | None) -> TokenCrypto:
    if crypto is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "GITHUB_TOKEN_KEY manque dans le .env du backend : il chiffre aussi ces tokens",
        )
    return crypto


@router.get("", response_model=DeploysOut)
def list_deploys(
    user: CurrentUser = Depends(get_current_user),
    repo: DeployConnectionRepository = Depends(get_deploy_repo),
    api: ProviderApi = Depends(get_provider_api),
    crypto: TokenCrypto | None = Depends(get_token_crypto),
):
    """Le dernier déploiement de chaque projet, sur tous les services connectés."""
    connections = {c["provider"]: c for c in repo.list()}
    states: list[ProviderState] = []
    deploys = []
    for provider in PROVIDERS:
        connection = connections.get(provider)
        if connection is None or crypto is None:
            states.append(ProviderState(provider=provider, connected=False))
            continue
        state = ProviderState(
            provider=provider,
            connected=True,
            account=connection.get("account_name"),
            team_id=connection.get("team_id"),
        )
        try:
            token = crypto.decrypt(connection["access_token"])
            deploys += fetch_deploys(api, provider, token, connection.get("team_id"))
        except (InvalidToken, DeployAuthError):
            repo.delete(user.id, provider)  # token révoqué ou illisible : il faut le recoller
            state = ProviderState(provider=provider, connected=False, error="Token refusé")
        except DeployError as exc:
            state.error = str(exc)
        states.append(state)

    return DeploysOut(
        configured=crypto is not None,
        providers=states,
        deploys=[asdict(d) for d in sort_deploys(deploys)],
    )


@router.put("/connections/{provider}", response_model=ProviderState)
def connect(
    provider: Provider,
    payload: DeployConnectionIn,
    user: CurrentUser = Depends(get_current_user),
    repo: DeployConnectionRepository = Depends(get_deploy_repo),
    api: ProviderApi = Depends(get_provider_api),
    crypto: TokenCrypto | None = Depends(get_token_crypto),
):
    """Vérifie le token auprès du service, puis le garde chiffré."""
    crypto = _require(crypto)
    team_id = payload.team_id if provider == "vercel" else None
    try:
        account = (
            api.vercel_account(payload.token, team_id)
            if provider == "vercel"
            else api.render_account(payload.token)
        )
    except DeployAuthError:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Token refusé : vérifie qu'il est copié en entier"
        ) from None
    except DeployError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from None

    repo.save(
        user.id,
        provider,
        {
            "access_token": crypto.encrypt(payload.token),
            "team_id": team_id,
            "account_name": account,
        },
    )
    return ProviderState(provider=provider, connected=True, account=account, team_id=team_id)


@router.delete("/connections/{provider}", status_code=status.HTTP_204_NO_CONTENT)
def disconnect(
    provider: Provider,
    user: CurrentUser = Depends(get_current_user),
    repo: DeployConnectionRepository = Depends(get_deploy_repo),
):
    repo.delete(user.id, provider)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
