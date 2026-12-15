from functools import lru_cache

from fastapi import Depends
from supabase import Client, ClientOptions, create_client

from app.auth import CurrentUser, get_current_user
from app.config import settings


def get_db(user: CurrentUser = Depends(get_current_user)) -> Client:
    """Client Supabase qui agit AVEC le token de l'utilisateur.

    Postgres applique donc les règles RLS : l'utilisateur ne voit que ses propres lignes,
    même si le code oublie un filtre.
    """
    return create_client(
        settings.supabase_url,
        settings.supabase_anon_key,
        options=ClientOptions(headers={"Authorization": f"Bearer {user.token}"}),
    )


@lru_cache
def get_admin_db() -> Client:
    """Client avec la clé secrète : contourne RLS.

    À utiliser UNIQUEMENT quand il n'y a pas d'utilisateur connecté
    (page publique de facture, webhook Stripe, relances planifiées).
    """
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
