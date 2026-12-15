from __future__ import annotations

import os
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pytest

# Valeurs factices : les tests n'appellent jamais le vrai Supabase
os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "sb_publishable_test")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test")

from fastapi.testclient import TestClient  # noqa: E402

from app.auth import CurrentUser, get_current_user  # noqa: E402
from app.main import app  # noqa: E402
from app.services.clients import ClientHasInvoicesError, get_client_repo  # noqa: E402

USER = CurrentUser(id=uuid4(), email="freelance@test.dev", token="fake")


class InMemoryClientRepo:
    """Remplace Supabase par un simple dictionnaire pendant les tests."""

    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}
        self.with_invoices: set[str] = set()

    def list(self) -> list[dict[str, Any]]:
        return list(self.rows.values())

    def get(self, client_id: UUID) -> dict[str, Any] | None:
        return self.rows.get(str(client_id))

    def create(self, owner_id: UUID, data: dict[str, Any]) -> dict[str, Any]:
        row = {
            **data,
            "id": str(uuid4()),
            "owner_id": str(owner_id),
            "created_at": datetime.now(UTC).isoformat(),
        }
        self.rows[row["id"]] = row
        return row

    def update(self, client_id: UUID, data: dict[str, Any]) -> dict[str, Any] | None:
        row = self.rows.get(str(client_id))
        if row is None:
            return None
        row.update(data)
        return row

    def delete(self, client_id: UUID) -> bool:
        if str(client_id) in self.with_invoices:
            raise ClientHasInvoicesError
        return self.rows.pop(str(client_id), None) is not None


@pytest.fixture
def repo() -> InMemoryClientRepo:
    return InMemoryClientRepo()


@pytest.fixture
def client(repo: InMemoryClientRepo) -> Iterator[TestClient]:
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_client_repo] = lambda: repo
    yield TestClient(app)
    app.dependency_overrides.clear()


# ---------- Factures ----------

from app.services.invoices import (  # noqa: E402
    UnknownClientError,
    get_invoice_repo,
    get_public_repo,
)


class InMemoryInvoiceRepo:
    def __init__(self, clients: InMemoryClientRepo) -> None:
        self.clients = clients
        self.rows: dict[str, dict[str, Any]] = {}
        self.counter = 0

    def _client_summary(self, client_id: str) -> dict[str, Any] | None:
        c = self.clients.rows.get(client_id)
        return {"id": c["id"], "name": c["name"], "email": c["email"]} if c else None

    def list(self, status: str | None = None) -> list[dict[str, Any]]:
        return [r for r in self.rows.values() if status is None or r["status"] == status]

    def get(self, invoice_id: UUID) -> dict[str, Any] | None:
        return self.rows.get(str(invoice_id))

    def create(self, owner_id: UUID, invoice: dict[str, Any], items: list[dict[str, Any]]):
        if invoice["client_id"] not in self.clients.rows:
            raise UnknownClientError
        self.counter += 1
        row = {
            **invoice,
            "id": str(uuid4()),
            "owner_id": str(owner_id),
            "number": f"INV-2026-{self.counter:04d}",
            "public_token": uuid4().hex + uuid4().hex[:16],
            "paid_at": None,
            "created_at": datetime.now(UTC).isoformat(),
        }
        row["items"] = [{**i, "id": str(uuid4())} for i in items]
        row["client"] = self._client_summary(row["client_id"])
        self.rows[row["id"]] = row
        return row

    def update(self, invoice_id: UUID, fields: dict[str, Any], items):
        row = self.rows.get(str(invoice_id))
        if row is None:
            return None
        if "client_id" in fields and fields["client_id"] not in self.clients.rows:
            raise UnknownClientError
        row.update(fields)
        if items is not None:
            row["items"] = [{**i, "id": str(uuid4())} for i in items]
        row["client"] = self._client_summary(row["client_id"])
        return row

    def get_profile(self, user_id) -> dict[str, Any] | None:
        return {"full_name": "Reda Test", "company": "Reda Dev", "address": "Casablanca"}

    def get_by_token(self, token: str) -> dict[str, Any] | None:
        for row in self.rows.values():
            if row["public_token"] == token and row["status"] != "draft":
                return row
        return None

    def set_status(self, invoice_id: UUID, status: str):
        row = self.rows[str(invoice_id)]
        row["status"] = status
        return row

    def delete(self, invoice_id: UUID) -> bool:
        return self.rows.pop(str(invoice_id), None) is not None


@pytest.fixture
def invoice_repo(repo: InMemoryClientRepo) -> InMemoryInvoiceRepo:
    return InMemoryInvoiceRepo(repo)


@pytest.fixture
def api(repo: InMemoryClientRepo, invoice_repo: InMemoryInvoiceRepo) -> Iterator[TestClient]:
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_client_repo] = lambda: repo
    app.dependency_overrides[get_invoice_repo] = lambda: invoice_repo
    app.dependency_overrides[get_public_repo] = lambda: invoice_repo
    yield TestClient(app)
    app.dependency_overrides.clear()
