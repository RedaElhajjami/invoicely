from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any
from urllib.parse import parse_qs, urlparse
from uuid import UUID, uuid4

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.config import settings
from app.main import app
from app.services.github import (
    GitHubApi,
    GitHubAuthError,
    TokenCrypto,
    collect_work_commits,
    get_github_api,
    get_github_repo,
)
from app.services.profiles import get_profile_repo
from tests.conftest import USER

KEY = Fernet.generate_key().decode()


def gh_commit(
    sha: str, at: str, message: str, login: str = "reda", parents: int = 1
) -> dict[str, Any]:
    return {
        "sha": sha,
        "html_url": f"https://github.com/reda/app/commit/{sha}",
        "author": {"login": login},
        "parents": [{"sha": "p"}] * parents,
        "commit": {"message": message, "author": {"date": at}},
    }


def gh_pull(number: int, title: str, updated_at: str) -> dict[str, Any]:
    return {
        "number": number,
        "title": title,
        "updated_at": updated_at,
        "html_url": f"https://github.com/reda/app/pull/{number}",
    }


class FakeGitHubApi:
    """Remplace GitHub pendant les tests."""

    def __init__(self) -> None:
        self.pulls: list[dict[str, Any]] = []
        self.pull_commits: dict[int, list[dict[str, Any]]] = {}
        self.commits: list[dict[str, Any]] = []
        self.token_valid = True
        self.revoked: list[str] = []

    def exchange_code(self, code: str) -> tuple[str, str]:
        if code != "good-code":
            raise GitHubAuthError("bad_verification_code")
        return "gho_secret", "repo,read:user"

    def revoke(self, token: str) -> None:
        self.revoked.append(token)

    def _check(self, token: str) -> None:
        if not self.token_valid or token != "gho_secret":
            raise GitHubAuthError("Token GitHub invalide")

    def get_user(self, token: str) -> dict[str, Any]:
        self._check(token)
        return {"login": "reda"}

    def list_repos(self, token: str) -> list[dict[str, Any]]:
        self._check(token)
        return [{"full_name": "reda/app", "private": True, "pushed_at": "2026-12-18T10:00:00Z"}]

    def list_open_issues(self, token: str, repo: str) -> list[dict[str, Any]]:
        self._check(token)
        return [
            {
                "number": 7,
                "title": "Le menu mobile ne s'ouvre pas",
                "html_url": f"https://github.com/{repo}/issues/7",
                "updated_at": "2026-12-19T10:00:00Z",
            }
        ]

    def list_recent_pulls(self, token: str, repo: str) -> list[dict[str, Any]]:
        self._check(token)
        return self.pulls

    def list_pull_commits(self, token: str, repo: str, number: int) -> list[dict[str, Any]]:
        return self.pull_commits.get(number, [])

    def list_commits(self, token: str, repo: str, author: str, since, until):
        self._check(token)
        return self.commits


class InMemoryGitHubRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def get(self, owner_id: UUID) -> dict[str, Any] | None:
        return self.rows.get(str(owner_id))

    def save(self, owner_id: UUID, login: str, encrypted_token: str, scope: str) -> None:
        self.rows[str(owner_id)] = {
            "github_login": login,
            "access_token": encrypted_token,
            "scope": scope,
        }

    def delete(self, owner_id: UUID) -> None:
        self.rows.pop(str(owner_id), None)


class InMemoryProfileRepo:
    def __init__(self) -> None:
        self.row: dict[str, Any] = {"id": str(USER.id), "currency": "EUR", "hourly_rate": 0}

    def get(self, user_id: UUID) -> dict[str, Any] | None:
        return self.row

    def update(self, user_id: UUID, fields: dict[str, Any]) -> dict[str, Any] | None:
        self.row.update(fields)
        return self.row


@pytest.fixture
def configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "github_client_id", "client-id")
    monkeypatch.setattr(settings, "github_client_secret", "client-secret")
    monkeypatch.setattr(settings, "github_token_key", KEY)


@pytest.fixture
def fake_api() -> FakeGitHubApi:
    return FakeGitHubApi()


@pytest.fixture
def gh_repo() -> InMemoryGitHubRepo:
    return InMemoryGitHubRepo()


@pytest.fixture
def profiles() -> InMemoryProfileRepo:
    return InMemoryProfileRepo()


@pytest.fixture
def gh(
    configured: None,
    fake_api: FakeGitHubApi,
    gh_repo: InMemoryGitHubRepo,
    profiles: InMemoryProfileRepo,
) -> Iterator[TestClient]:
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_github_api] = lambda: fake_api
    app.dependency_overrides[get_github_repo] = lambda: gh_repo
    app.dependency_overrides[get_profile_repo] = lambda: profiles
    yield TestClient(app)
    app.dependency_overrides.clear()


def connect(gh: TestClient) -> None:
    url = gh.get("/github/authorize").json()["url"]
    state = parse_qs(urlparse(url).query)["state"][0]
    res = gh.post("/github/callback", json={"code": "good-code", "state": state})
    assert res.status_code == 200, res.text


# ---------- Connexion OAuth ----------


def test_status_when_not_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "github_client_id", "")
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_github_repo] = InMemoryGitHubRepo
    try:
        res = TestClient(app).get("/github/status")
        assert res.json() == {"configured": False, "connected": False, "login": None}
        assert TestClient(app).get("/github/authorize").status_code == 503
    finally:
        app.dependency_overrides.clear()


def test_authorize_url_points_to_github(gh: TestClient) -> None:
    url = urlparse(gh.get("/github/authorize").json()["url"])
    params = parse_qs(url.query)
    assert url.netloc == "github.com" and url.path == "/login/oauth/authorize"
    assert params["client_id"] == ["client-id"]
    assert params["redirect_uri"] == ["http://localhost:3000/settings/github/callback"]
    assert params["scope"] == ["repo read:user"]


def test_callback_stores_encrypted_token(gh: TestClient, gh_repo: InMemoryGitHubRepo) -> None:
    connect(gh)
    row = gh_repo.rows[str(USER.id)]
    assert row["github_login"] == "reda"
    assert row["access_token"] != "gho_secret"  # jamais en clair en base
    assert TokenCrypto(KEY).decrypt(row["access_token"]) == "gho_secret"
    assert gh.get("/github/status").json() == {
        "configured": True,
        "connected": True,
        "login": "reda",
    }


def test_callback_refuses_state_of_another_user(gh: TestClient) -> None:
    state = TokenCrypto(KEY).make_state(uuid4())
    res = gh.post("/github/callback", json={"code": "good-code", "state": state})
    assert res.status_code == 400


def test_callback_refuses_forged_state(gh: TestClient) -> None:
    res = gh.post("/github/callback", json={"code": "good-code", "state": "n'importe quoi"})
    assert res.status_code == 400


def test_callback_with_bad_code(gh: TestClient) -> None:
    url = gh.get("/github/authorize").json()["url"]
    state = parse_qs(urlparse(url).query)["state"][0]
    res = gh.post("/github/callback", json={"code": "bad", "state": state})
    assert res.status_code == 400


def test_disconnect_revokes_and_forgets(
    gh: TestClient, gh_repo: InMemoryGitHubRepo, fake_api: FakeGitHubApi
) -> None:
    connect(gh)
    assert gh.delete("/github/connection").status_code == 204
    assert gh_repo.rows == {}
    assert fake_api.revoked == ["gho_secret"]


def test_repos_requires_connection(gh: TestClient) -> None:
    assert gh.get("/github/repos").status_code == 409


def test_repos_list(gh: TestClient) -> None:
    connect(gh)
    assert gh.get("/github/repos").json()[0]["full_name"] == "reda/app"


def test_issues_list(gh: TestClient) -> None:
    assert gh.get("/github/issues", params={"repo": "reda/app"}).status_code == 409
    connect(gh)
    issues = gh.get("/github/issues", params={"repo": "reda/app"}).json()
    assert issues[0]["number"] == 7
    assert issues[0]["html_url"] == "https://github.com/reda/app/issues/7"
    assert gh.get("/github/issues", params={"repo": "pas un dépôt"}).status_code == 400


def test_revoked_token_forgets_connection(
    gh: TestClient, gh_repo: InMemoryGitHubRepo, fake_api: FakeGitHubApi
) -> None:
    connect(gh)
    fake_api.token_valid = False
    res = gh.get("/github/repos")
    assert res.status_code == 409
    assert gh_repo.rows == {}


# ---------- Lignes proposées ----------


def test_suggestions_from_prs_and_commits(
    gh: TestClient, fake_api: FakeGitHubApi, profiles: InMemoryProfileRepo
) -> None:
    connect(gh)
    profiles.row["hourly_rate"] = 5000
    fake_api.pulls = [
        gh_pull(7, "Fix bug paiement", "2026-12-16T12:00:00Z"),
        gh_pull(3, "Vieille PR", "2026-11-01T12:00:00Z"),  # hors période : ignorée
    ]
    fake_api.pull_commits = {
        7: [
            gh_commit("a1", "2026-12-15T09:00:00Z", "fix: montant en centimes"),
            gh_commit("a2", "2026-12-15T10:30:00Z", "test: webhook\n\ndétails"),
            gh_commit("x", "2026-12-15T10:45:00Z", "commit d'un collègue", login="autre"),
        ],
        3: [gh_commit("old", "2026-11-01T09:00:00Z", "vieux")],
    }
    fake_api.commits = [
        gh_commit("s7", "2026-12-16T12:00:00Z", "Fix bug paiement (#7)"),  # squash : déjà compté
        gh_commit("m", "2026-12-16T12:05:00Z", "Merge branch 'x'", parents=2),  # merge : ignoré
        gh_commit("d1", "2026-12-17T14:00:00Z", "docs: README"),
    ]

    res = gh.get(
        "/github/suggestions",
        params={"repo": "reda/app", "since": "2026-12-14", "until": "2026-12-20"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["hourly_rate"] == 5000
    assert [(i["description"], i["hours"]) for i in body["items"]] == [
        ("Fix bug paiement (#7)", "2.00"),  # 30 min + 1 h 30
        ("Développement du 17/12/2026 : docs: README", "0.50"),
    ]
    assert [c["sha"] for c in body["items"][0]["commits"]] == ["a1", "a2"]
    assert body["items"][0]["commits"][1]["message"] == "test: webhook"
    assert body["total_hours"] == "2.50"


def test_suggestions_validates_period(gh: TestClient) -> None:
    connect(gh)
    base = {"repo": "reda/app"}
    res = gh.get(
        "/github/suggestions", params={**base, "since": "2026-12-20", "until": "2026-12-1"}
    )
    assert res.status_code == 422
    res = gh.get(
        "/github/suggestions", params={**base, "since": "2026-12-20", "until": "2026-12-10"}
    )
    assert res.status_code == 422
    res = gh.get(
        "/github/suggestions", params={**base, "since": "2026-10-01", "until": "2026-12-10"}
    )
    assert res.status_code == 422


def test_suggestions_rejects_bad_repo_name(gh: TestClient) -> None:
    connect(gh)
    res = gh.get(
        "/github/suggestions",
        params={"repo": "../../user", "since": "2026-12-14", "until": "2026-12-20"},
    )
    assert res.status_code == 422


# ---------- Client HTTP GitHub (sans réseau) ----------


def test_github_api_paginates_commits() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        assert request.headers["Authorization"] == "Bearer tok"
        page = int(request.url.params["page"])
        count = 100 if page == 1 else 3
        return httpx.Response(200, json=[{"sha": f"{page}-{i}"} for i in range(count)])

    api = GitHubApi(httpx.Client(transport=httpx.MockTransport(handler)))
    start = datetime(2026, 12, 14, tzinfo=UTC)
    commits = api.list_commits("tok", "reda/app", "reda", start, start)
    assert len(commits) == 103 and len(calls) == 2


def test_github_api_raises_auth_error_on_401() -> None:
    api = GitHubApi(httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(401))))
    with pytest.raises(GitHubAuthError):
        api.get_user("tok")


def test_exchange_code(configured: None) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        form = parse_qs(request.content.decode())
        assert form["client_secret"] == ["client-secret"]
        assert form["code"] == ["abc"]
        return httpx.Response(200, json={"access_token": "gho_x", "scope": "repo"})

    api = GitHubApi(httpx.Client(transport=httpx.MockTransport(handler)))
    assert api.exchange_code("abc") == ("gho_x", "repo")


def test_exchange_code_error(configured: None) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=json.dumps({"error": "bad_verification_code"}))

    api = GitHubApi(httpx.Client(transport=httpx.MockTransport(handler)))
    with pytest.raises(GitHubAuthError):
        api.exchange_code("abc")


def test_collect_ignores_commits_outside_period() -> None:
    api = FakeGitHubApi()
    api.commits = [
        gh_commit("in", "2026-12-15T09:00:00Z", "dedans"),
        gh_commit("out", "2026-12-21T09:00:00Z", "dehors"),
    ]
    start = datetime(2026, 12, 14, tzinfo=UTC)
    end = datetime(2026, 12, 21, tzinfo=UTC)
    work = collect_work_commits(api, "gho_secret", "reda/app", "reda", start, end)  # type: ignore[arg-type]
    assert [w.sha for w in work] == ["in"]


# ---------- Profil ----------


def test_profile_update_hourly_rate(gh: TestClient) -> None:
    res = gh.patch("/profile", json={"hourly_rate": 6000, "currency": "mad"})
    assert res.status_code == 200
    assert res.json()["hourly_rate"] == 6000 and res.json()["currency"] == "MAD"
    assert gh.patch("/profile", json={"hourly_rate": -1}).status_code == 422


def test_invalid_token_key_gives_clear_error(
    gh: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "github_token_key", "la_cle_de_l_etape_3")
    res = gh.get("/github/authorize")
    assert res.status_code == 503
    assert "GITHUB_TOKEN_KEY" in res.json()["detail"]


def test_profile_account_mode(gh: TestClient) -> None:
    assert gh.get("/profile").json()["account_mode"] == "freelancer"
    res = gh.patch("/profile", json={"account_mode": "student"})
    assert res.status_code == 200
    assert res.json()["account_mode"] == "student"
    assert gh.patch("/profile", json={"account_mode": "boss"}).status_code == 422
