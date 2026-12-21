from typing import Any
from uuid import UUID

from fastapi import Depends
from supabase import Client

from app.db import get_db

Row = dict[str, Any]


class ProfileRepository:
    def __init__(self, db: Client) -> None:
        self.db = db

    def get(self, user_id: UUID) -> Row | None:
        res = self.db.table("profiles").select("*").eq("id", str(user_id)).limit(1).execute()
        return res.data[0] if res.data else None

    def update(self, user_id: UUID, fields: Row) -> Row | None:
        if fields:
            self.db.table("profiles").update(fields).eq("id", str(user_id)).execute()
        return self.get(user_id)


def get_profile_repo(db: Client = Depends(get_db)) -> ProfileRepository:
    return ProfileRepository(db)
