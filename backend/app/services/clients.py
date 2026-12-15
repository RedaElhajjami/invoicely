from typing import Any
from uuid import UUID

from fastapi import Depends
from postgrest.exceptions import APIError
from supabase import Client

from app.db import get_db

Row = dict[str, Any]


class ClientHasInvoicesError(Exception):
    """Le client a des factures : on ne peut pas le supprimer."""


class ClientRepository:
    """Toutes les requêtes SQL sur la table clients, au même endroit."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def list(self) -> list[Row]:
        res = self.db.table("clients").select("*").order("created_at", desc=True).execute()
        return res.data

    def get(self, client_id: UUID) -> Row | None:
        res = self.db.table("clients").select("*").eq("id", str(client_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def create(self, owner_id: UUID, data: Row) -> Row:
        res = self.db.table("clients").insert({**data, "owner_id": str(owner_id)}).execute()
        return res.data[0]

    def update(self, client_id: UUID, data: Row) -> Row | None:
        res = self.db.table("clients").update(data).eq("id", str(client_id)).execute()
        return res.data[0] if res.data else None

    def delete(self, client_id: UUID) -> bool:
        try:
            res = self.db.table("clients").delete().eq("id", str(client_id)).execute()
        except APIError as exc:
            if exc.code == "23503":  # violation de clé étrangère : des factures existent
                raise ClientHasInvoicesError from exc
            raise
        return bool(res.data)


def get_client_repo(db: Client = Depends(get_db)) -> ClientRepository:
    return ClientRepository(db)
