"""Tableau Kanban : une tâche est dans une colonne (todo, in_progress, done) à une position."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import Depends
from postgrest.exceptions import APIError
from supabase import Client

from app.db import get_db

Row = dict[str, Any]


class UnknownClientError(Exception):
    """Le client n'existe pas ou n'appartient pas au freelancer."""


def reorder(column: list[str], task_id: str, index: int) -> list[str]:
    """Place task_id à l'index voulu dans la colonne (liste d'ids déjà triée).

    Fonction pure : renvoie le nouvel ordre. Un index trop grand met la tâche en bas.
    """
    ids = [i for i in column if i != task_id]
    ids.insert(min(index, len(ids)), task_id)
    return ids


class TaskRepository:
    """Requêtes faites AVEC le token du freelancer (RLS : il ne voit que ses tâches)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def list(self, client_id: UUID | None = None) -> list[Row]:
        query = self.db.table("tasks").select("*")
        if client_id is not None:
            query = query.eq("client_id", str(client_id))
        return query.order("status").order("position").order("created_at").execute().data

    def get(self, task_id: UUID) -> Row | None:
        res = self.db.table("tasks").select("*").eq("id", str(task_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def column(self, client_id: str, status: str) -> list[str]:
        res = (
            self.db.table("tasks")
            .select("id")
            .eq("client_id", client_id)
            .eq("status", status)
            .order("position")
            .order("created_at")
            .execute()
        )
        return [r["id"] for r in res.data]

    def create(self, owner_id: UUID, data: Row) -> Row:
        # Nouvelle tâche : en bas de sa colonne
        position = len(self.column(data["client_id"], data["status"]))
        try:
            res = (
                self.db.table("tasks")
                .insert({**data, "owner_id": str(owner_id), "position": position})
                .execute()
            )
        except APIError as exc:
            # 42501 : RLS refuse (client d'un autre) ; 23503 : client inexistant
            if exc.code in {"42501", "23503"}:
                raise UnknownClientError from exc
            raise
        return res.data[0]

    def update(self, task_id: UUID, data: Row) -> Row | None:
        res = self.db.table("tasks").update(data).eq("id", str(task_id)).execute()
        return res.data[0] if res.data else None

    def set_place(self, task_id: str, status: str, position: int) -> None:
        self.db.table("tasks").update({"status": status, "position": position}).eq(
            "id", task_id
        ).execute()

    def delete(self, task_id: UUID) -> bool:
        res = self.db.table("tasks").delete().eq("id", str(task_id)).execute()
        return bool(res.data)


def get_task_repo(db: Client = Depends(get_db)) -> TaskRepository:
    return TaskRepository(db)


def move_task(repo: TaskRepository, task: Row, status: str, index: int) -> None:
    """Déplace une tâche (même colonne ou autre colonne) et renumérote les positions."""
    task_id, client_id, old_status = task["id"], task["client_id"], task["status"]
    target = reorder(repo.column(client_id, status), task_id, index)
    for position, other_id in enumerate(target):
        repo.set_place(other_id, status, position)
    if old_status != status:
        # Referme le trou laissé dans l'ancienne colonne
        for position, other_id in enumerate(repo.column(client_id, old_status)):
            repo.set_place(other_id, old_status, position)
