from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.config import settings
from app.main import app
from app.services.activity import (
    Activity,
    collect_activity,
    pushed_branches,
    summarize,
)
from app.services.github import (
    GitHubAuthError,
    GitHubError,
    GitHubNotFoundError,
    TokenCrypto,
    get_github_api,
    get_github_repo,
)
from app.services.projects import get_project_repo
from app.services.tasks import get_task_repo
from tests.conftest import USER
from tests.test_github import KEY, InMemoryGitHubRepo, gh_commit

PARIS = ZoneInfo("Europe/Paris")


def push(repo: str, branch: str, at: str) -> dict[str, Any]:
    return {
        "type": "PushEvent",
        "created_at": at,
        "repo": {"name": repo},
        "payload": {"ref": f"refs/heads/{branch}", "head": "abc"},
    }


def search_pull(
    repo: str,
    number: int,
    created: str,
    merged: str | None = None,
    updated: str | None = None,
    draft: bool = False,
) -> dict[str, Any]:
    return {
        "number": number,
        "title": f"PR {number}",
        "html_url": f"https://github.com/{repo}/pull/{number}",
        "repository_url": f"https://api.github.com/repos/{repo}",
        "created_at": created,
        "updated_at": updated or created,
        "draft": draft,
        "comments": 2,
        "user": {"login": "ami"},
        "pull_request": {"merged_at": merged},
    }


class FakeActivityApi:
    def __init__(self) -> None:
        self.events: list[dict[str, Any]] = []
        self.commits: dict[tuple[str, str], list[dict[str, Any]]] = {}
        self.searches: dict[str, list[dict[str, Any]]] = {}
        self.queries: list[str] = []
        self.fail: Exception | None = None
        self.user: dict[str, Any] = {"login": "reda", "name": "Reda El Hajjami", "id": 7}
        self.repos: list[dict[str, Any]] = []

    def get_user(self, token: str) -> dict[str, Any]:
        return self.user

    def list_repos(self, token: str) -> list[dict[str, Any]]:
        return self.repos

    def list_user_events(self, token: str, login: str, page: int) -> list[dict[str, Any]]:
        if self.fail:
            raise self.fail
        return self.events if page == 1 else []

    def list_commits(self, token, repo, author, since, until, branch=None):
        key = (repo, branch or "main")
        if key not in self.commits:
            raise GitHubNotFoundError("branche supprimée")
        return self.commits[key]

    def search_pulls(self, token: str, query: str) -> list[dict[str, Any]]:
        if self.fail:
            raise self.fail
        self.queries.append(query)
        for marker, items in self.searches.items():
            if marker in query:
                return items
        return []


SINCE = datetime(2026, 12, 18, tzinfo=UTC)
UNTIL = datetime(2026, 12, 21, tzinfo=UTC)


# ---------- Branches poussées ----------


def test_pushed_branches_keeps_recent_unique_branches() -> None:
    events = [
        push("reda/app", "main", "2026-12-20T10:00:00Z"),
        {"type": "WatchEvent", "created_at": "2026-12-20T09:00:00Z", "repo": {"name": "x/y"}},
        push("reda/app", "main", "2026-12-19T10:00:00Z"),
        push("reda/app", "feat/login", "2026-12-19T09:00:00Z"),
        {**push("reda/app", "v1", "2026-12-19T08:00:00Z"), "payload": {"ref": "refs/tags/v1"}},
        push("reda/old", "main", "2026-12-10T10:00:00Z"),  # avant la période
    ]
    assert pushed_branches(events, SINCE) == [("reda/app", "main"), ("reda/app", "feat/login")]


# ---------- Collecte ----------


def test_collect_activity_reads_every_branch_once() -> None:
    api = FakeActivityApi()
    api.events = [
        push("reda/app", "main", "2026-12-21T08:00:00Z"),  # poussé ce matin
        push("reda/app", "feat/login", "2026-12-20T18:00:00Z"),
        push("reda/gone", "fix", "2026-12-20T17:00:00Z"),  # branche supprimée depuis
        push("reda/blog", "main", "2026-12-19T12:00:00Z"),
    ]
    shared = gh_commit("s1", "2026-12-20T17:00:00Z", "feat: formulaire")
    api.commits = {
        ("reda/app", "main"): [
            gh_commit("m1", "2026-12-20T21:00:00Z", "fix: faute"),  # fait hier, poussé ce matin
            gh_commit("merge", "2026-12-20T21:30:00Z", "Merge", parents=2),
            shared,
        ],
        ("reda/app", "feat/login"): [shared],
        ("reda/blog", "main"): [
            gh_commit("b1", "2026-12-19T12:00:00Z", "post: noël\n\ndétails"),
            gh_commit("old", "2026-12-01T12:00:00Z", "trop vieux"),
        ],
    }
    api.searches = {
        "author:reda": [
            search_pull("reda/app", 4, "2026-12-19T10:00:00Z", merged="2026-12-20T10:00:00Z"),
            search_pull("reda/app", 3, "2026-12-01T10:00:00Z", merged="2026-12-19T10:00:00Z"),
            search_pull("reda/blog", 9, "2026-12-20T10:00:00Z"),
        ]
    }

    activity = collect_activity(api, "tok", "reda", SINCE, UNTIL)  # type: ignore[arg-type]

    assert [c.sha for c in activity.commits] == ["b1", "s1", "m1"]  # du plus ancien au plus récent
    assert activity.commits[0].message == "post: noël"
    assert activity.commits[0].repo == "reda/blog"
    assert {p.number for p in activity.pulls_opened} == {4, 9}
    assert {p.number for p in activity.pulls_merged} == {4, 3}
    assert api.queries == ["author:reda updated:>=2026-12-18"]


def unlinked_commit(sha: str, at: str, name: str, email: str) -> dict[str, Any]:
    """Commit fait avec un email que GitHub ne relie à aucun compte : `author` est vide."""
    commit = gh_commit(sha, at, f"commit {sha}")
    commit["author"] = None
    commit["commit"]["author"].update({"name": name, "email": email})
    return commit


def test_collect_activity_counts_commits_with_unknown_email() -> None:
    api = FakeActivityApi()
    api.events = [push("reda/app", "main", "2026-12-20T20:00:00Z")]
    linked = gh_commit("a", "2026-12-20T09:00:00Z", "relié au compte", login="RedaElhajjami")
    linked["commit"]["author"]["email"] = "pro@reda.dev"
    api.commits = {
        ("reda/app", "main"): [
            linked,
            unlinked_commit("b", "2026-12-20T10:00:00Z", "RedaElhajjami", "perso@mail.com"),
            unlinked_commit("c", "2026-12-20T11:00:00Z", "Reda El Hajjami", "autre@mail.com"),
            unlinked_commit("d", "2026-12-20T12:00:00Z", "Quelqu'un", "pro@reda.dev"),
            unlinked_commit("e", "2026-12-20T13:00:00Z", "Yasmine", "yasmine@mail.com"),
            gh_commit("f", "2026-12-20T14:00:00Z", "collègue", login="yasmine"),
        ]
    }
    api.user["login"] = "RedaElhajjami"

    activity = collect_activity(api, "tok", "RedaElhajjami", SINCE, UNTIL)  # type: ignore[arg-type]

    # a : relié ; b : même nom que le login ; c : nom du profil ; d : email déjà vu sur « a »
    assert {c.sha for c in activity.commits} == {"a", "b", "c", "d"}


def test_collect_activity_uses_recently_pushed_repos() -> None:
    """Le flux d'activité GitHub est en retard : les dépôts poussés aujourd'hui comptent."""
    api = FakeActivityApi()
    api.repos = [
        {"full_name": "reda/app", "default_branch": "main", "pushed_at": "2026-12-20T15:00:00Z"},
        {"full_name": "reda/old", "default_branch": "main", "pushed_at": "2026-11-01T15:00:00Z"},
    ]
    api.commits = {("reda/app", "main"): [gh_commit("x", "2026-12-20T14:00:00Z", "fix")]}

    activity = collect_activity(api, "tok", "reda", SINCE, UNTIL)  # type: ignore[arg-type]

    assert [c.sha for c in activity.commits] == ["x"]


def test_summarize_by_repo_and_day() -> None:
    api = FakeActivityApi()
    api.events = [push("reda/app", "main", "2026-12-20T20:00:00Z")]
    api.commits = {
        ("reda/app", "main"): [
            # 23h30 UTC le 19 = 00h30 le 20 à Paris
            gh_commit("a", "2026-12-19T23:30:00Z", "a"),
            gh_commit("b", "2026-12-20T00:30:00Z", "b"),  # +60 min, même session
            gh_commit("c", "2026-12-18T09:00:00Z", "c"),
        ]
    }
    activity = collect_activity(api, "tok", "reda", SINCE, UNTIL)  # type: ignore[arg-type]
    repos, days = summarize(activity, PARIS, date(2026, 12, 18), date(2026, 12, 20))

    assert len(repos) == 1
    repo = repos[0]
    assert (repo.repo, repo.commits_count, repo.minutes) == ("reda/app", 3, 30 + 30 + 60)
    assert [d.day for d in repo.days] == [date(2026, 12, 20), date(2026, 12, 18)]
    assert [c.sha for c in repo.days[0].commits] == ["b", "a"]  # plus récent en premier
    assert [(d.day.day, d.commits, d.minutes) for d in days] == [
        (18, 1, 30),
        (19, 0, 0),
        (20, 2, 90),
    ]


def test_summarize_keeps_repos_with_only_pulls() -> None:
    api = FakeActivityApi()
    api.searches = {"author": [search_pull("team/api", 1, "2026-12-19T10:00:00Z")]}
    activity = collect_activity(api, "tok", "reda", SINCE, UNTIL)  # type: ignore[arg-type]
    repos, _ = summarize(activity, UTC, date(2026, 12, 18), date(2026, 12, 20))
    assert [(r.repo, len(r.pulls_opened)) for r in repos] == [("team/api", 1)]


def test_summarize_empty_activity() -> None:
    repos, days = summarize(Activity(), UTC, date(2026, 12, 20), date(2026, 12, 20))
    assert repos == []
    assert [(d.commits, d.minutes) for d in days] == [(0, 0)]


# ---------- API ----------


class DoneTaskRepo:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []

    def list_completed(self, since: str, until: str) -> list[dict[str, Any]]:
        self.calls.append((since, until))
        return [
            {
                "id": "t1",
                "title": "Maquette",
                "completed_at": "2026-12-20T10:00:00+00:00",
                "client": None,
                "project": {"name": "PFE"},
            }
        ]


@pytest.fixture
def setup(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "github_client_id", "client-id")
    monkeypatch.setattr(settings, "github_client_secret", "client-secret")
    monkeypatch.setattr(settings, "github_token_key", KEY)
    api, connections, tasks = FakeActivityApi(), InMemoryGitHubRepo(), DoneTaskRepo()
    connections.save(USER.id, "reda", TokenCrypto(KEY).encrypt("gho_secret"), "repo")
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_github_api] = lambda: api
    app.dependency_overrides[get_github_repo] = lambda: connections
    app.dependency_overrides[get_task_repo] = lambda: tasks
    yield TestClient(app), api, connections, tasks
    app.dependency_overrides.clear()


PERIOD = {"since": "2026-12-18", "until": "2026-12-20", "tz": "Europe/Paris"}


def test_activity_requires_token() -> None:
    assert TestClient(app).get("/activity", params=PERIOD).status_code == 401


def test_activity_endpoint(setup) -> None:
    client, api, _, tasks = setup
    api.events = [push("reda/app", "main", "2026-12-20T20:00:00Z")]
    api.commits = {("reda/app", "main"): [gh_commit("a", "2026-12-20T10:00:00Z", "feat: a")]}
    res = client.get("/activity", params=PERIOD)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["github"] == {
        "configured": True,
        "connected": True,
        "login": "reda",
        "error": None,
    }
    assert (body["commits_count"], body["total_minutes"]) == (1, 30)
    assert body["repos"][0]["days"][0]["commits"][0]["branch"] == "main"
    assert len(body["days"]) == 3
    assert body["tasks_done"] == [
        {"id": "t1", "title": "Maquette", "completed_at": "2026-12-20T10:00:00Z", "board": "PFE"}
    ]
    # Jours complets dans le fuseau du navigateur
    assert tasks.calls == [("2026-12-18T00:00:00+01:00", "2026-12-21T00:00:00+01:00")]


def test_activity_without_github_still_shows_tasks(setup) -> None:
    client, _, connections, _ = setup
    connections.delete(USER.id)
    body = client.get("/activity", params=PERIOD).json()
    assert body["github"]["connected"] is False
    assert body["repos"] == []
    assert len(body["tasks_done"]) == 1


def test_activity_github_down_keeps_page(setup) -> None:
    client, api, _, _ = setup
    api.fail = GitHubError("GitHub ne répond pas")
    body = client.get("/activity", params=PERIOD).json()
    assert body["github"]["connected"] is True
    assert body["github"]["error"] == "GitHub ne répond pas"


def test_activity_revoked_token_forgets_connection(setup) -> None:
    client, api, connections, _ = setup
    api.fail = GitHubAuthError("révoqué")
    body = client.get("/activity", params=PERIOD).json()
    assert body["github"]["connected"] is False
    assert connections.get(USER.id) is None


@pytest.mark.parametrize(
    "params",
    [
        {"since": "2026-12-20", "until": "2026-12-18"},
        {"since": "2026-11-01", "until": "2026-12-20"},
    ],
)
def test_activity_validates_period(setup, params: dict) -> None:
    client, *_ = setup
    assert client.get("/activity", params=params).status_code == 422


# ---------- Revues de PR ----------


def test_reviews(setup) -> None:
    client, api, _, _ = setup
    now = datetime.now(UTC)
    old = (now - timedelta(days=5)).isoformat().replace("+00:00", "Z")
    fresh = (now - timedelta(hours=2)).isoformat().replace("+00:00", "Z")
    api.searches = {
        "review-requested:reda": [search_pull("team/api", 7, old)],
        "review:approved": [search_pull("team/web", 2, fresh)],
        "review:changes_requested": [search_pull("team/web", 3, old)],
        "author:reda": [
            search_pull("team/web", 3, old),
            search_pull("team/web", 2, fresh),
            search_pull("team/web", 5, old, draft=True),
        ],
    }
    res = client.get("/activity/reviews")
    assert res.status_code == 200, res.text
    body = res.json()
    assert [(p["number"], p["stale"]) for p in body["to_review"]] == [(7, True)]
    mine = {p["number"]: p for p in body["mine"]}
    assert [p["number"] for p in body["mine"]][-1] == 2  # la plus récente en dernier
    assert mine[3]["review"] == "changes_requested"
    assert mine[3]["stale"] is True
    assert mine[2]["review"] == "approved"
    assert mine[5]["stale"] is False  # un brouillon ne « traîne » pas
    assert all("is:open archived:false" in q for q in api.queries)


def test_reviews_without_github(setup) -> None:
    client, _, connections, _ = setup
    connections.delete(USER.id)
    body = client.get("/activity/reviews").json()
    assert body == {
        "github": {"configured": True, "connected": False, "login": None, "error": None},
        "to_review": [],
        "mine": [],
    }


# ---------- Projets perso ----------


class InMemoryProjectRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def list(self) -> list[dict[str, Any]]:
        return list(self.rows.values())

    def create(self, owner_id: UUID, name: str) -> dict[str, Any]:
        row = {"id": str(uuid4()), "name": name, "created_at": datetime.now(UTC).isoformat()}
        self.rows[row["id"]] = row
        return row

    def rename(self, project_id: UUID, name: str) -> dict[str, Any] | None:
        row = self.rows.get(str(project_id))
        if row:
            row["name"] = name
        return row

    def delete(self, project_id: UUID) -> bool:
        return self.rows.pop(str(project_id), None) is not None


@pytest.fixture
def projects() -> Iterator[TestClient]:
    repo = InMemoryProjectRepo()
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_project_repo] = lambda: repo
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_projects_crud(projects: TestClient) -> None:
    res = projects.post("/projects", json={"name": "  PFE  "})
    assert res.status_code == 201
    project = res.json()
    assert project["name"] == "PFE"
    assert projects.patch(f"/projects/{project['id']}", json={"name": "Stage"}).json()["name"] == (
        "Stage"
    )
    assert [p["name"] for p in projects.get("/projects").json()] == ["Stage"]
    assert projects.delete(f"/projects/{project['id']}").status_code == 204
    assert projects.delete(f"/projects/{project['id']}").status_code == 404
    assert projects.patch(f"/projects/{uuid4()}", json={"name": "X"}).status_code == 404


@pytest.mark.parametrize("name", ["", "   ", "x" * 81])
def test_projects_reject_bad_names(projects: TestClient, name: str) -> None:
    assert projects.post("/projects", json={"name": name}).status_code == 422
