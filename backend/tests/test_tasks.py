from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.main import app
from app.services.tasks import Board, UnknownClientError, board_of, get_task_repo, reorder
from tests.conftest import USER

CLIENT_A = str(uuid4())
CLIENT_B = str(uuid4())
PROJECT = str(uuid4())  # projet perso (sans client)
ISSUE = "https://github.com/reda/site-acme/issues/12"


# ---------- Ordre dans une colonne (fonction pure) ----------


def test_reorder_moves_inside_column() -> None:
    assert reorder(["a", "b", "c"], "c", 0) == ["c", "a", "b"]
    assert reorder(["a", "b", "c"], "a", 2) == ["b", "c", "a"]


def test_reorder_inserts_from_other_column() -> None:
    assert reorder(["a", "b"], "x", 1) == ["a", "x", "b"]


def test_reorder_index_too_big_goes_to_bottom() -> None:
    assert reorder(["a", "b"], "x", 99) == ["a", "b", "x"]


# ---------- Faux dépôt ----------


class InMemoryTaskRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def _sorted(self, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        order = {"todo": 0, "in_progress": 1, "done": 2}
        return sorted(rows, key=lambda r: (order[r["status"]], r["position"], r["created_at"]))

    def list(self, board: Board | None = None) -> list[dict[str, Any]]:
        rows = [r for r in self.rows.values() if board is None or r.get(board[0]) == board[1]]
        return self._sorted(rows)

    def get(self, task_id: UUID) -> dict[str, Any] | None:
        return self.rows.get(str(task_id))

    def column(self, board: Board, status: str) -> list[str]:
        rows = [
            r for r in self.rows.values() if r.get(board[0]) == board[1] and r["status"] == status
        ]
        return [r["id"] for r in self._sorted(rows)]

    def create(self, owner_id: UUID, data: dict[str, Any]) -> dict[str, Any]:
        if data.get("client_id") not in {CLIENT_A, CLIENT_B, None} or data.get(
            "project_id"
        ) not in {PROJECT, None}:
            raise UnknownClientError
        now = datetime.now(UTC).isoformat()
        row = {
            "description": None,
            "github_issue_url": None,
            **data,
            "id": str(uuid4()),
            "owner_id": str(owner_id),
            "position": len(self.column(board_of(data), data["status"])),
            "completed_at": None,
            "created_at": now,
            "updated_at": now,
        }
        self.rows[row["id"]] = row
        return row

    def update(self, task_id: UUID, data: dict[str, Any]) -> dict[str, Any] | None:
        row = self.rows.get(str(task_id))
        if row is None:
            return None
        row.update(data)
        return row

    def set_place(self, task_id: str, status: str, position: int) -> None:
        self.rows[task_id].update(status=status, position=position)

    def delete(self, task_id: UUID) -> bool:
        return self.rows.pop(str(task_id), None) is not None


@pytest.fixture
def board() -> Iterator[tuple[TestClient, InMemoryTaskRepo]]:
    repo = InMemoryTaskRepo()
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_task_repo] = lambda: repo
    yield TestClient(app), repo
    app.dependency_overrides.clear()


def add(client: TestClient, title: str, client_id: str = CLIENT_A, **extra: Any) -> dict:
    res = client.post("/tasks", json={"client_id": client_id, "title": title, **extra})
    assert res.status_code == 201, res.text
    return res.json()


def titles(tasks: list[dict], status: str) -> list[str]:
    return [t["title"] for t in tasks if t["status"] == status]


# ---------- API ----------


def test_tasks_require_token() -> None:
    assert TestClient(app).get("/tasks").status_code == 401


def test_create_goes_to_bottom_of_todo(board) -> None:
    client, _ = board
    first = add(client, "Maquette")
    second = add(client, "Intégration", github_issue_url=f" {ISSUE} ")
    assert (first["status"], first["position"]) == ("todo", 0)
    assert second["position"] == 1
    assert second["github_issue_url"] == ISSUE
    assert "owner_id" not in second


def test_list_filters_by_client(board) -> None:
    client, _ = board
    add(client, "Tâche A")
    add(client, "Tâche B", client_id=CLIENT_B)
    tasks = client.get("/tasks", params={"client_id": CLIENT_B}).json()
    assert [t["title"] for t in tasks] == ["Tâche B"]


@pytest.mark.parametrize(
    "link",
    ["https://gitlab.com/a/b/issues/1", "https://github.com/a/b", "javascript:alert(1)"],
)
def test_rejects_non_github_links(board, link: str) -> None:
    client, _ = board
    res = client.post(
        "/tasks", json={"client_id": CLIENT_A, "title": "X", "github_issue_url": link}
    )
    assert res.status_code == 422


def test_unknown_client_returns_400(board) -> None:
    client, _ = board
    res = client.post("/tasks", json={"client_id": str(uuid4()), "title": "X"})
    assert res.status_code == 400


def test_move_to_other_column_and_close_the_gap(board) -> None:
    client, repo = board
    a, b, c = (add(client, t) for t in ("A", "B", "C"))
    add(client, "D", status="in_progress")

    res = client.post(f"/tasks/{b['id']}/move", json={"status": "in_progress", "index": 0})
    assert res.status_code == 200
    tasks = res.json()
    assert titles(tasks, "todo") == ["A", "C"]
    assert titles(tasks, "in_progress") == ["B", "D"]
    # Positions renumérotées sans trou dans les deux colonnes
    assert [repo.rows[i]["position"] for i in (a["id"], c["id"])] == [0, 1]


def test_move_inside_same_column(board) -> None:
    client, _ = board
    add(client, "A")
    add(client, "B")
    c = add(client, "C")
    tasks = client.post(f"/tasks/{c['id']}/move", json={"status": "todo", "index": 0}).json()
    assert titles(tasks, "todo") == ["C", "A", "B"]


def test_move_rejects_bad_status_and_unknown_task(board) -> None:
    client, _ = board
    a = add(client, "A")
    assert (
        client.post(f"/tasks/{a['id']}/move", json={"status": "x", "index": 0}).status_code == 422
    )
    assert (
        client.post(f"/tasks/{a['id']}/move", json={"status": "done", "index": -1}).status_code
        == 422
    )
    res = client.post(f"/tasks/{uuid4()}/move", json={"status": "done", "index": 0})
    assert res.status_code == 404


def test_update_and_remove_link(board) -> None:
    client, _ = board
    a = add(client, "A", github_issue_url=ISSUE)
    res = client.patch(f"/tasks/{a['id']}", json={"title": "A bis", "github_issue_url": ""})
    assert res.status_code == 200
    assert res.json()["title"] == "A bis"
    assert res.json()["github_issue_url"] is None
    assert client.patch(f"/tasks/{a['id']}", json={}).status_code == 400
    assert client.patch(f"/tasks/{uuid4()}", json={"title": "Z"}).status_code == 404


def test_delete_task(board) -> None:
    client, _ = board
    a = add(client, "A")
    assert client.delete(f"/tasks/{a['id']}").status_code == 204
    assert client.delete(f"/tasks/{a['id']}").status_code == 404


# ---------- Projets perso (sans client) ----------


def test_task_in_personal_project(board) -> None:
    client, _ = board
    res = client.post("/tasks", json={"project_id": PROJECT, "title": "Chapitre 2 du PFE"})
    assert res.status_code == 201, res.text
    task = res.json()
    assert task["client_id"] is None
    assert task["project_id"] == PROJECT
    add(client, "Tâche client")
    tasks = client.get("/tasks", params={"project_id": PROJECT}).json()
    assert [t["title"] for t in tasks] == ["Chapitre 2 du PFE"]


def test_move_inside_personal_project(board) -> None:
    client, _ = board
    for title in ("A", "B"):
        client.post("/tasks", json={"project_id": PROJECT, "title": title})
    add(client, "Client", status="done")
    a = client.get("/tasks", params={"project_id": PROJECT}).json()[0]
    tasks = client.post(f"/tasks/{a['id']}/move", json={"status": "done", "index": 0}).json()
    # Seules les tâches du projet sont renvoyées : la tâche du client n'est pas mélangée
    assert titles(tasks, "done") == ["A"]
    assert titles(tasks, "todo") == ["B"]


@pytest.mark.parametrize(
    "board_ids",
    [{}, {"client_id": CLIENT_A, "project_id": PROJECT}],
)
def test_task_needs_exactly_one_board(board, board_ids: dict) -> None:
    client, _ = board
    assert client.post("/tasks", json={"title": "X", **board_ids}).status_code == 422


def test_list_rejects_both_filters(board) -> None:
    client, _ = board
    res = client.get("/tasks", params={"client_id": CLIENT_A, "project_id": PROJECT})
    assert res.status_code == 400
