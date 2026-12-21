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
    """Le client (ou le projet perso) n'existe pas ou appartient à quelqu'un d'autre."""


# Un tableau Kanban = les tâches d'un client OU d'un projet perso : ("client_id", id)
Board = tuple[str, str]
BOARD_KEYS = ("client_id", "project_id")


def board_of(task: Row) -> Board:
    """Le tableau auquel appartient une tâche."""
    for key in BOARD_KEYS:
        if task.get(key):
            return key, str(task[key])
    raise ValueError("Tâche sans client ni projet")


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

    def list(self, board: Board | None = None) -> list[Row]:
        query = self.db.table("tasks").select("*")
        if board is not None:
            query = query.eq(board[0], board[1])
        return query.order("status").order("position").order("created_at").execute().data

    def get(self, task_id: UUID) -> Row | None:
        res = self.db.table("tasks").select("*").eq("id", str(task_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def list_completed(self, since: str, until: str) -> list[Row]:
        """Tâches passées dans « Fait » sur la période, avec le nom de leur client ou projet."""
        return (
            self.db.table("tasks")
            .select("id, title, completed_at, client:clients(name), project:projects(name)")
            .gte("completed_at", since)
            .lt("completed_at", until)
            .order("completed_at", desc=True)
            .execute()
            .data
        )

    def column(self, board: Board, status: str) -> list[str]:
        res = (
            self.db.table("tasks")
            .select("id")
            .eq(board[0], board[1])
            .eq("status", status)
            .order("position")
            .order("created_at")
            .execute()
        )
        return [r["id"] for r in res.data]

    def create(self, owner_id: UUID, data: Row) -> Row:
        # Nouvelle tâche : en bas de sa colonne
        position = len(self.column(board_of(data), data["status"]))
        try:
            res = (
                self.db.table("tasks")
                .insert({**data, "owner_id": str(owner_id), "position": position})
                .execute()
            )
        except APIError as exc:
            # 42501 : RLS refuse (client ou projet d'un autre) ; 23503 : inexistant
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
    task_id, board, old_status = task["id"], board_of(task), task["status"]
    target = reorder(repo.column(board, status), task_id, index)
    for position, other_id in enumerate(target):
        repo.set_place(other_id, status, position)
    if old_status != status:
        # Referme le trou laissé dans l'ancienne colonne
        for position, other_id in enumerate(repo.column(board, old_status)):
            repo.set_place(other_id, old_status, position)
