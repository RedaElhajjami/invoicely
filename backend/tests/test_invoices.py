from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client_id(api: TestClient) -> str:
    res = api.post("/clients", json={"name": "ACME", "email": "contact@acme.com"})
    return res.json()["id"]


def invoice_payload(client_id: str, **overrides) -> dict:
    return {
        "client_id": client_id,
        "issue_date": "2026-12-01",
        "due_date": "2026-12-31",
        "tax_rate": 2000,
        "discount": 0,
        "items": [
            {"description": "Développement", "quantity": "2", "unit_price": 50000},
            {"description": "Réunion", "quantity": "1.5", "unit_price": 10000},
        ],
        **overrides,
    }


def test_invoices_require_token() -> None:
    assert TestClient(app).get("/invoices").status_code == 401


def test_create_invoice_computes_totals(api: TestClient, client_id: str) -> None:
    res = api.post("/invoices", json=invoice_payload(client_id))
    assert res.status_code == 201
    inv = res.json()
    assert inv["number"] == "INV-2026-0001"
    assert inv["status"] == "draft"
    assert [i["amount"] for i in inv["items"]] == [100000, 15000]
    assert inv["subtotal"] == 115000
    assert inv["total"] == 138000  # + 20 %
    assert inv["client"]["name"] == "ACME"


def test_numbers_increment(api: TestClient, client_id: str) -> None:
    api.post("/invoices", json=invoice_payload(client_id))
    second = api.post("/invoices", json=invoice_payload(client_id)).json()
    assert second["number"] == "INV-2026-0002"


def test_create_rejects_due_before_issue(api: TestClient, client_id: str) -> None:
    res = api.post("/invoices", json=invoice_payload(client_id, due_date="2026-11-01"))
    assert res.status_code == 422


def test_create_rejects_no_items(api: TestClient, client_id: str) -> None:
    assert api.post("/invoices", json=invoice_payload(client_id, items=[])).status_code == 422


def test_create_rejects_discount_above_subtotal(api: TestClient, client_id: str) -> None:
    res = api.post("/invoices", json=invoice_payload(client_id, discount=99999999))
    assert res.status_code == 422


def test_create_rejects_unknown_client(api: TestClient) -> None:
    res = api.post("/invoices", json=invoice_payload(str(uuid4())))
    assert res.status_code == 422


def test_list_and_filter_by_status(api: TestClient, client_id: str) -> None:
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    assert len(api.get("/invoices").json()) == 1
    assert api.get("/invoices?status=draft").json()[0]["id"] == inv["id"]
    assert api.get("/invoices?status=paid").json() == []


def test_update_draft_recomputes_totals(api: TestClient, client_id: str) -> None:
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    res = api.patch(f"/invoices/{inv['id']}", json={"tax_rate": 0})
    assert res.status_code == 200
    assert res.json()["total"] == 115000

    items = [{"description": "Forfait", "quantity": "1", "unit_price": 20000}]
    res = api.patch(f"/invoices/{inv['id']}", json={"items": items})
    assert res.json()["subtotal"] == 20000
    assert len(res.json()["items"]) == 1


def test_cannot_update_cancelled_invoice(api: TestClient, client_id: str) -> None:
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    assert api.post(f"/invoices/{inv['id']}/cancel").json()["status"] == "cancelled"
    assert api.patch(f"/invoices/{inv['id']}", json={"tax_rate": 0}).status_code == 409


def test_delete_only_drafts(api: TestClient, client_id: str, invoice_repo) -> None:
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    invoice_repo.rows[inv["id"]]["status"] = "sent"
    assert api.delete(f"/invoices/{inv['id']}").status_code == 409

    draft = api.post("/invoices", json=invoice_payload(client_id)).json()
    assert api.delete(f"/invoices/{draft['id']}").status_code == 204
    assert api.get(f"/invoices/{draft['id']}").status_code == 404
