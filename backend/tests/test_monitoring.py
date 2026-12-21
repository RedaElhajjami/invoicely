from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.config import settings
from app.main import app
from app.services import monitoring
from app.services.emails import get_email_sender
from app.services.monitoring import (
    CheckResult,
    get_monitor_job_repo,
    get_monitor_repo,
    get_site_checker,
    is_public_host,
    next_state,
    run_monitors,
    uptime_percent,
)
from tests.conftest import USER
from tests.test_emails_and_reminders import FakeSender

NOW = datetime(2026, 12, 21, 9, 0, tzinfo=UTC)


# ---------- Décision « tombé / revenu » ----------


def test_first_success_goes_up_without_alert() -> None:
    t = next_state("unknown", 0, is_up=True)
    assert (t.status, t.consecutive_failures, t.event) == ("up", 0, None)


def test_one_failure_is_not_enough_to_alert() -> None:
    t = next_state("up", 0, is_up=False)
    assert (t.status, t.consecutive_failures, t.event) == ("up", 1, None)


def test_second_failure_marks_down_and_alerts() -> None:
    t = next_state("up", 1, is_up=False)
    assert (t.status, t.consecutive_failures, t.event) == ("down", 2, "down")


def test_still_down_does_not_alert_again() -> None:
    t = next_state("down", 5, is_up=False)
    assert (t.status, t.consecutive_failures, t.event) == ("down", 6, None)


def test_recovery_alerts() -> None:
    t = next_state("down", 6, is_up=True)
    assert (t.status, t.consecutive_failures, t.event) == ("up", 0, "up")


def test_uptime_percent() -> None:
    assert uptime_percent([]) is None
    checks = [{"is_up": True}, {"is_up": True}, {"is_up": True}, {"is_up": False}]
    assert uptime_percent(checks) == 75.0


def test_internal_addresses_are_refused() -> None:
    assert asyncio.run(is_public_host("127.0.0.1")) is False
    assert asyncio.run(is_public_host("localhost")) is False
    assert asyncio.run(is_public_host("192.168.1.10")) is False
    assert asyncio.run(is_public_host("169.254.169.254")) is False
    assert asyncio.run(is_public_host("8.8.8.8")) is True


def test_check_site_refuses_internal_url() -> None:
    result = asyncio.run(monitoring.check_site("http://127.0.0.1:8000/health"))
    assert result.is_up is False
    assert "non autorisée" in (result.error or "")


# ---------- Faux dépôts ----------


class FakeJobRepo:
    def __init__(self, monitors: list[dict[str, Any]]) -> None:
        self.monitors = {m["id"]: m for m in monitors}
        self.checks: list[dict[str, Any]] = []
        self.purged_before: datetime | None = None

    def active_monitors(self) -> list[dict[str, Any]]:
        return [m for m in self.monitors.values() if m["is_active"]]

    def get(self, monitor_id: str) -> dict[str, Any] | None:
        return self.monitors.get(monitor_id)

    def save(self, monitor_id: str, check: dict[str, Any], fields: dict[str, Any]) -> None:
        self.checks.append({"monitor_id": monitor_id, **check})
        self.monitors[monitor_id].update(fields)

    def owner_email(self, owner_id: str) -> str | None:
        return "freelance@test.dev"

    def purge_checks_before(self, before: datetime) -> None:
        self.purged_before = before


def monitor(status: str = "up", failures: int = 0, active: bool = True, **extra: Any) -> dict:
    return {
        "id": str(uuid4()),
        "owner_id": str(USER.id),
        "client_id": None,
        "name": "Site ACME",
        "url": "https://acme.example",
        "is_active": active,
        "status": status,
        "consecutive_failures": failures,
        "last_checked_at": None,
        "last_status_code": None,
        "last_response_ms": None,
        "last_error": None,
        "status_changed_at": None,
        "created_at": NOW.isoformat(),
        **extra,
    }


def checker_returning(**results: CheckResult):
    async def checker(url: str) -> CheckResult:
        return results.get(url, CheckResult(True, 200, 120))

    return checker


# ---------- La tâche ----------


def test_job_records_checks_and_alerts_on_down() -> None:
    m = monitor(status="up", failures=1)
    repo = FakeJobRepo([m])
    sender = FakeSender()
    down = CheckResult(False, 503, 80, "Erreur HTTP 503")
    stats = run_monitors(repo, sender, checker_returning(**{m["url"]: down}), NOW)

    assert stats == {"checked": 1, "up": 0, "down": 1, "alerts": 1, "errors": 0}
    assert repo.monitors[m["id"]]["status"] == "down"
    assert repo.monitors[m["id"]]["status_changed_at"] == NOW.isoformat()
    assert repo.checks[0]["is_up"] is False and repo.checks[0]["status_code"] == 503
    assert len(sender.sent) == 1
    assert sender.sent[0].to == "freelance@test.dev"
    assert "hors ligne" in sender.sent[0].subject
    assert "Erreur HTTP 503" in sender.sent[0].html
    assert repo.purged_before == NOW - timedelta(days=7)


def test_job_alerts_on_recovery() -> None:
    m = monitor(status="down", failures=4)
    repo = FakeJobRepo([m])
    sender = FakeSender()
    run_monitors(repo, sender, checker_returning(), NOW)
    assert repo.monitors[m["id"]]["status"] == "up"
    assert "de nouveau en ligne" in sender.sent[0].subject


def test_job_skips_paused_sites_and_no_alert_when_nothing_changes() -> None:
    active = monitor(status="up")
    paused = monitor(status="up", active=False, url="https://pause.example")
    repo = FakeJobRepo([active, paused])
    sender = FakeSender()
    stats = run_monitors(repo, sender, checker_returning(), NOW)
    assert stats["checked"] == 1
    assert [c["monitor_id"] for c in repo.checks] == [active["id"]]
    assert sender.sent == []


def test_email_failure_does_not_lose_the_state() -> None:
    m = monitor(status="up", failures=1)
    repo = FakeJobRepo([m])
    down = CheckResult(False, error="Pas de réponse en 10 s")
    stats = run_monitors(repo, FakeSender(fail=True), checker_returning(**{m["url"]: down}), NOW)
    assert stats["errors"] == 0
    assert repo.monitors[m["id"]]["status"] == "down"


def test_checker_crash_counts_as_down() -> None:
    m = monitor(status="up")
    repo = FakeJobRepo([m])

    async def broken(url: str) -> CheckResult:
        raise ValueError("boom")

    run_monitors(repo, FakeSender(), broken, NOW)
    assert repo.checks[0]["is_up"] is False
    assert repo.monitors[m["id"]]["consecutive_failures"] == 1


def test_jobs_monitors_requires_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "jobs_secret", "s3cret")
    repo = FakeJobRepo([monitor()])
    app.dependency_overrides[get_monitor_job_repo] = lambda: repo
    app.dependency_overrides[get_email_sender] = lambda: FakeSender()
    app.dependency_overrides[get_site_checker] = lambda: checker_returning()
    try:
        client = TestClient(app)
        assert client.post("/jobs/monitors").status_code == 401
        assert client.post("/jobs/monitors", headers={"X-Jobs-Secret": "faux"}).status_code == 401
        ok = client.post("/jobs/monitors", headers={"X-Jobs-Secret": "s3cret"})
        assert ok.status_code == 200
        assert ok.json()["checked"] == 1
    finally:
        app.dependency_overrides.clear()


# ---------- API /monitors ----------


class InMemoryMonitorRepo:
    def __init__(self, job_repo: FakeJobRepo) -> None:
        self.job_repo = job_repo  # même stockage que la tâche

    def _with_checks(self, row: dict[str, Any]) -> dict[str, Any]:
        checks = [c for c in self.job_repo.checks if c["monitor_id"] == row["id"]]
        return {**row, "client": None, "checks": checks}

    def list(self) -> list[dict[str, Any]]:
        return [self._with_checks(m) for m in self.job_repo.monitors.values()]

    def get(self, monitor_id: UUID) -> dict[str, Any] | None:
        row = self.job_repo.monitors.get(str(monitor_id))
        return self._with_checks(row) if row else None

    def create(self, owner_id: UUID, data: dict[str, Any]) -> dict[str, Any]:
        row = monitor(status="unknown", **data)
        self.job_repo.monitors[row["id"]] = row
        return self._with_checks(row)

    def update(self, monitor_id: UUID, data: dict[str, Any]) -> dict[str, Any] | None:
        row = self.job_repo.monitors.get(str(monitor_id))
        if row is None:
            return None
        row.update(data)
        return self._with_checks(row)

    def delete(self, monitor_id: UUID) -> bool:
        return self.job_repo.monitors.pop(str(monitor_id), None) is not None


@pytest.fixture
def sites():
    job_repo = FakeJobRepo([])
    repo = InMemoryMonitorRepo(job_repo)
    sender = FakeSender()
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_monitor_repo] = lambda: repo
    app.dependency_overrides[get_monitor_job_repo] = lambda: job_repo
    app.dependency_overrides[get_email_sender] = lambda: sender
    app.dependency_overrides[get_site_checker] = lambda: checker_returning()
    yield TestClient(app), job_repo
    app.dependency_overrides.clear()


def test_monitors_require_token() -> None:
    assert TestClient(app).get("/monitors").status_code == 401


def test_create_list_and_check_now(sites) -> None:
    client, job_repo = sites
    res = client.post("/monitors", json={"name": "Site ACME", "url": " https://acme.example "})
    assert res.status_code == 201
    created = res.json()
    assert created["url"] == "https://acme.example"
    assert created["status"] == "unknown"
    assert "owner_id" not in created

    checked = client.post(f"/monitors/{created['id']}/check")
    assert checked.status_code == 200
    body = checked.json()
    assert body["status"] == "up"
    assert body["last_response_ms"] == 120
    assert body["uptime_percent"] == 100.0
    assert len(body["recent_checks"]) == 1

    assert [m["id"] for m in client.get("/monitors").json()] == [created["id"]]


@pytest.mark.parametrize("url", ["acme.example", "ftp://acme.example", "https://ac me.example"])
def test_create_rejects_bad_url(sites, url: str) -> None:
    client, _ = sites
    assert client.post("/monitors", json={"name": "X", "url": url}).status_code == 422


def test_pause_and_change_url_resets_status(sites) -> None:
    client, job_repo = sites
    created = client.post("/monitors", json={"name": "A", "url": "https://a.example"}).json()
    job_repo.monitors[created["id"]].update(status="down", consecutive_failures=3)

    paused = client.patch(f"/monitors/{created['id']}", json={"is_active": False}).json()
    assert paused["is_active"] is False
    assert paused["status"] == "down"  # mettre en pause ne change pas l'état

    moved = client.patch(f"/monitors/{created['id']}", json={"url": "https://b.example"}).json()
    assert moved["status"] == "unknown"
    assert job_repo.monitors[created["id"]]["consecutive_failures"] == 0


def test_update_empty_and_unknown(sites) -> None:
    client, _ = sites
    created = client.post("/monitors", json={"name": "A", "url": "https://a.example"}).json()
    assert client.patch(f"/monitors/{created['id']}", json={}).status_code == 400
    assert client.patch(f"/monitors/{uuid4()}", json={"name": "B"}).status_code == 404
    assert client.post(f"/monitors/{uuid4()}/check").status_code == 404


def test_delete_monitor(sites) -> None:
    client, _ = sites
    created = client.post("/monitors", json={"name": "A", "url": "https://a.example"}).json()
    assert client.delete(f"/monitors/{created['id']}").status_code == 204
    assert client.get(f"/monitors/{created['id']}").status_code == 404
