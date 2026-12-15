from fastapi.testclient import TestClient

from app.services.dashboard import compute_stats
from tests.test_invoices import invoice_payload


def row(status: str, total: int, currency: str = "EUR", created: str = "2026-12-01") -> dict:
    return {"status": status, "total": total, "currency": currency, "created_at": created}


def test_stats_by_status() -> None:
    stats = compute_stats(
        [
            row("paid", 1000),
            row("sent", 2000),
            row("overdue", 500),
            row("draft", 9999),  # ignoré
            row("cancelled", 7777),  # ignoré
        ]
    )
    assert stats["totals"] == [
        {"currency": "EUR", "invoiced": 3500, "paid": 1000, "pending": 2000, "overdue": 500}
    ]
    assert stats["counts"] == {"draft": 1, "sent": 1, "paid": 1, "overdue": 1, "cancelled": 1}


def test_currencies_are_never_mixed() -> None:
    stats = compute_stats([row("paid", 1000, "EUR"), row("paid", 5000, "MAD")])
    assert [t["currency"] for t in stats["totals"]] == ["EUR", "MAD"]
    assert stats["totals"][1]["paid"] == 5000


def test_recent_invoices_newest_first() -> None:
    invoices = [row("sent", i, created=f"2026-12-{i:02d}") for i in range(1, 9)]
    recent = compute_stats(invoices)["recent"]
    assert [r["total"] for r in recent] == [8, 7, 6, 5, 4]


def test_dashboard_endpoint(api: TestClient, invoice_repo) -> None:
    client_id = api.post("/clients", json={"name": "A", "email": "a@a.com"}).json()["id"]
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    invoice_repo.rows[inv["id"]]["status"] = "sent"

    res = api.get("/dashboard/stats")
    assert res.status_code == 200
    body = res.json()
    assert body["totals"][0]["pending"] == 138000
    assert body["recent"][0]["number"] == "INV-2026-0001"
