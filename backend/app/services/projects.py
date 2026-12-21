"""Projets perso : un tableau Kanban qui n'est relié à aucun client."""

from typing import Any
from uuid import UUID

from fastapi import Depends
from supabase import Client

from app.db import get_db

Row = dict[str, Any]


class ProjectRepository:
    """Requêtes faites AVEC le token de l'utilisateur (RLS : il ne voit que ses projets)."""

    def __init__(self, db: Client) -> None:
        self.db = db

    def list(self) -> list[Row]:
        return self.db.table("projects").select("*").order("created_at").execute().data

    def create(self, owner_id: UUID, name: str) -> Row:
        res = self.db.table("projects").insert({"owner_id": str(owner_id), "name": name}).execute()
        return res.data[0]

    def rename(self, project_id: UUID, name: str) -> Row | None:
        res = self.db.table("projects").update({"name": name}).eq("id", str(project_id)).execute()
        return res.data[0] if res.data else None

    def delete(self, project_id: UUID) -> bool:
        # Les tâches du projet partent avec lui (on delete cascade)
        res = self.db.table("projects").delete().eq("id", str(project_id)).execute()
        return bool(res.data)


def get_project_repo(db: Client = Depends(get_db)) -> ProjectRepository:
    return ProjectRepository(db)
