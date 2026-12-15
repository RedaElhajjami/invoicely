from dataclasses import dataclass, field
from functools import lru_cache
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

bearer = HTTPBearer(auto_error=False)


@lru_cache
def get_jwks_client() -> jwt.PyJWKClient:
    # Clés publiques de Supabase, mises en cache : pas de secret à stocker
    return jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")


@dataclass(frozen=True)
class CurrentUser:
    id: UUID
    email: str | None
    token: str = field(repr=False)  # gardé pour appeler Supabase "au nom" de l'utilisateur


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token manquant")
    token = creds.credentials
    try:
        key = get_jwks_client().get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            leeway=30,  # tolère un petit décalage d'horloge
        )
    except jwt.PyJWTError as exc:
        print(f"[auth] JWT refusé : {type(exc).__name__}: {exc}", flush=True)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token invalide") from None
    return CurrentUser(id=UUID(payload["sub"]), email=payload.get("email"), token=token)
