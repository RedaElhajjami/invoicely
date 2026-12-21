from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.config import settings
from app.main import app
from app.services.deploys import (
    DeployAuthError,
    DeployError,
    build_deploy_email,
    get_deploy_job_repo,
    get_deploy_repo,
    get_provider_api,
    latest_per_project,
    render_to_deploy,
    run_deploy_alerts,
    vercel_to_deploy,
)
from app.services.emails import get_email_sender
from app.services.github import TokenCrypto
from tests.conftest import USER
from tests.test_github import KEY

NOW = datetime(2026, 12, 21, 12, 0, tzinfo=UTC)


def ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def vercel_item(uid: str, name: str, state: str, age_min: int, target: str | None = "production"):
    return {
        "uid": uid,
        "name": name,
        "readyState": state,
        "created": ms(NOW - timedelta(minutes=age_min)),
        "url": f"{name}-{uid}.vercel.app",
        "inspectorUrl": f"https://vercel.com/reda/{name}/{uid}",
        "target": target,
        "meta": {
            "githubCommitRef": "main",
            "githubCommitSha": "abc1234def",
            "githubCommitMessage": "fix: build\n\ndétails",
        },
    }


RENDER_SERVICE = {
    "id": "srv-1",
    "name": "invoicely-api",
    "branch": "main",
    "dashboardUrl": "https://dashboard.render.com/web/srv-1",
    "serviceDetails": {"url": "https://invoicely-api.onrender.com"},
    "suspended": "not_suspended",
}


def render_deploy(status: str, age_min: int = 5, deploy_id: str = "dep-1") -> dict[str, Any]:
    return {
        "id": deploy_id,
        "status": status,
        "createdAt": (NOW - timedelta(minutes=age_min)).isoformat().replace("+00:00", "Z"),
        "commit": {"id": "fff0000aaa", "message": "feat: api\nplus"},
    }


class FakeProviderApi:
    def __init__(self) -> None:
        self.vercel: list[dict[str, Any]] = []
        self.render_status = "live"
        self.fail: Exception | None = None
        self.valid = {"vercel-token", "render-token"}

    def _check(self, token: str) -> None:
        if self.fail:
            raise self.fail
        if token not in self.valid:
            raise DeployAuthError("Token refusé")

    def vercel_account(self, token: str, team_id: str | None) -> str:
        self._check(token)
        return team_id or "reda"

    def vercel_deploys(self, token: str, team_id: str | None) -> list[dict[str, Any]]:
        self._check(token)
        return self.vercel

    def render_account(self, token: str) -> str:
        self._check(token)
        return "Reda"

    def render_services(self, token: str) -> list[dict[str, Any]]:
        self._check(token)
        return [RENDER_SERVICE, {**RENDER_SERVICE, "id": "srv-2", "suspended": "suspended"}]

    def render_last_deploy(self, token: str, service_id: str) -> dict[str, Any] | None:
        return render_deploy(self.render_status)


# ---------- Conversion ----------


def test_vercel_conversion() -> None:
    deploy = vercel_to_deploy(vercel_item("d1", "site", "ERROR", 3))
    assert deploy.status == "failed"
    assert deploy.url == "https://site-d1.vercel.app"
    assert deploy.logs_url == "https://vercel.com/reda/site/d1"
    assert deploy.commit_message == "fix: build"
    assert deploy.created_at == NOW - timedelta(minutes=3)


def test_latest_per_project_prefers_production() -> None:
    deploys = [
        vercel_to_deploy(vercel_item("preview", "site", "READY", 1, target=None)),
        vercel_to_deploy(vercel_item("prod", "site", "READY", 10)),
        vercel_to_deploy(vercel_item("old", "site", "ERROR", 60)),
        vercel_to_deploy(vercel_item("blog1", "blog", "BUILDING", 2, target=None)),
    ]
    latest = {d.project: d.id for d in latest_per_project(deploys)}
    assert latest == {"site": "prod", "blog": "blog1"}


@pytest.mark.parametrize(
    ("status", "expected"),
    [("live", "ready"), ("build_failed", "failed"), ("update_in_progress", "building")],
)
def test_render_conversion(status: str, expected: str) -> None:
    deploy = render_to_deploy(RENDER_SERVICE, render_deploy(status))
    assert deploy.status == expected
    assert deploy.logs_url == "https://dashboard.render.com/web/srv-1/deploys/dep-1"
    assert deploy.commit_message == "feat: api"


# ---------- API ----------


class InMemoryDeployRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def list(self) -> list[dict[str, Any]]:
        return [{"provider": p, **r} for p, r in self.rows.items()]

    def save(self, owner_id: UUID, provider: str, fields: dict[str, Any]) -> None:
        self.rows[provider] = fields

    def delete(self, owner_id: UUID, provider: str) -> None:
        self.rows.pop(provider, None)


@pytest.fixture
def setup(monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[TestClient, FakeProviderApi, Any]]:
    monkeypatch.setattr(settings, "github_token_key", KEY)
    api, repo = FakeProviderApi(), InMemoryDeployRepo()
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_provider_api] = lambda: api
    app.dependency_overrides[get_deploy_repo] = lambda: repo
    yield TestClient(app), api, repo
    app.dependency_overrides.clear()


def test_deploys_require_token() -> None:
    assert TestClient(app).get("/deploys").status_code == 401


def test_connect_stores_encrypted_token(setup) -> None:
    client, _, repo = setup
    res = client.put("/deploys/connections/vercel", json={"token": " vercel-token ", "team_id": ""})
    assert res.status_code == 200, res.text
    assert res.json() == {
        "provider": "vercel",
        "connected": True,
        "account": "reda",
        "team_id": None,
        "error": None,
    }
    stored = repo.rows["vercel"]["access_token"]
    assert stored != "vercel-token"
    assert TokenCrypto(KEY).decrypt(stored) == "vercel-token"


def test_connect_rejects_bad_token_and_provider(setup) -> None:
    client, _, repo = setup
    res = client.put("/deploys/connections/render", json={"token": "mauvais-token"})
    assert res.status_code == 400
    assert repo.rows == {}
    assert client.put("/deploys/connections/heroku", json={"token": "x" * 10}).status_code == 422


def test_list_deploys_failed_first(setup) -> None:
    client, api, _ = setup
    client.put("/deploys/connections/vercel", json={"token": "vercel-token"})
    client.put("/deploys/connections/render", json={"token": "render-token"})
    api.vercel = [vercel_item("v1", "site", "READY", 1), vercel_item("v2", "blog", "ERROR", 30)]
    body = client.get("/deploys").json()
    assert body["configured"] is True
    assert [p["connected"] for p in body["providers"]] == [True, True]
    assert [(d["project"], d["status"]) for d in body["deploys"]] == [
        ("blog", "failed"),
        ("site", "ready"),
        ("invoicely-api", "ready"),  # le service suspendu est ignoré
    ]


def test_revoked_token_disconnects(setup) -> None:
    client, api, repo = setup
    client.put("/deploys/connections/vercel", json={"token": "vercel-token"})
    api.valid.clear()
    body = client.get("/deploys").json()
    assert body["providers"][0] == {
        "provider": "vercel",
        "connected": False,
        "account": None,
        "team_id": None,
        "error": "Token refusé",
    }
    assert "vercel" not in repo.rows


def test_provider_down_keeps_connection(setup) -> None:
    client, api, repo = setup
    client.put("/deploys/connections/render", json={"token": "render-token"})
    api.fail = DeployError("Le service ne répond pas")
    body = client.get("/deploys").json()
    assert body["providers"][1]["connected"] is True
    assert body["providers"][1]["error"] == "Le service ne répond pas"
    assert "render" in repo.rows


def test_disconnect(setup) -> None:
    client, _, repo = setup
    client.put("/deploys/connections/render", json={"token": "render-token"})
    assert client.delete("/deploys/connections/render").status_code == 204
    assert repo.rows == {}


def test_not_configured(setup, monkeypatch: pytest.MonkeyPatch) -> None:
    client, *_ = setup
    monkeypatch.setattr(settings, "github_token_key", "")
    assert client.get("/deploys").json()["configured"] is False
    assert (
        client.put("/deploys/connections/vercel", json={"token": "vercel-token"}).status_code == 503
    )


# ---------- Alertes par email ----------


class FakeJobRepo:
    def __init__(self, crypto: TokenCrypto) -> None:
        self.rows = [
            {
                "owner_id": "u1",
                "provider": "vercel",
                "access_token": crypto.encrypt("vercel-token"),
            },
            {"owner_id": "u2", "provider": "render", "access_token": crypto.encrypt("bad")},
        ]
        self.alerted: set[tuple[str, str]] = set()

    def connections(self) -> list[dict[str, Any]]:
        return self.rows

    def already_alerted(self, provider: str, ids: list[str]) -> set[str]:
        return {i for p, i in self.alerted if p == provider and i in ids}

    def mark_alerted(self, owner_id: str, provider: str, deploy_id: str) -> None:
        self.alerted.add((provider, deploy_id))

    def owner_email(self, owner_id: str) -> str | None:
        return f"{owner_id}@test.dev"


class FakeSender:
    def __init__(self) -> None:
        self.sent: list[Any] = []

    def send(self, email: Any) -> None:
        self.sent.append(email)


def test_alerts_once_per_failed_deploy() -> None:
    crypto = TokenCrypto(KEY)
    repo, api, sender = FakeJobRepo(crypto), FakeProviderApi(), FakeSender()
    api.vercel = [
        vercel_item("new", "site", "ERROR", 20),
        vercel_item("ok", "blog", "READY", 5),
        vercel_item("old", "docs", "ERROR", 60 * 30),  # plus de 24 h : pas d'email
    ]
    stats = run_deploy_alerts(repo, api, sender, crypto.decrypt, NOW)  # type: ignore[arg-type]
    assert stats == {"connections": 2, "failed": 1, "emails": 1, "errors": 1}
    assert sender.sent[0].to == "u1@test.dev"
    assert "site" in sender.sent[0].subject
    assert "https://vercel.com/reda/site/new" in sender.sent[0].html

    # Deuxième passage : déjà signalé, pas de nouvel email
    run_deploy_alerts(repo, api, sender, crypto.decrypt, NOW)  # type: ignore[arg-type]
    assert len(sender.sent) == 1


def test_deploy_email_without_commit() -> None:
    deploy = render_to_deploy(RENDER_SERVICE, {**render_deploy("build_failed"), "commit": None})
    email = build_deploy_email("a@b.c", deploy)
    assert "invoicely-api" in email.html
    assert "Render" in email.subject


def test_jobs_deploys_requires_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "jobs_secret", "s3cret")
    monkeypatch.setattr(settings, "github_token_key", KEY)
    crypto = TokenCrypto(KEY)
    repo, api, sender = FakeJobRepo(crypto), FakeProviderApi(), FakeSender()
    app.dependency_overrides[get_deploy_job_repo] = lambda: repo
    app.dependency_overrides[get_provider_api] = lambda: api
    app.dependency_overrides[get_email_sender] = lambda: sender
    try:
        client = TestClient(app)
        assert client.post("/jobs/deploys").status_code == 401
        res = client.post("/jobs/deploys", headers={"X-Jobs-Secret": "s3cret"})
        assert res.status_code == 200
        assert res.json()["connections"] == 2
    finally:
        app.dependency_overrides.clear()
