from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

NEW_CLIENT = {"name": "ACME", "email": "contact@acme.com", "company": "ACME SARL"}


def test_health() -> None:
    assert TestClient(app).get("/health").json() == {"status": "ok"}


def test_clients_requires_token() -> None:
    assert TestClient(app).get("/clients").status_code == 401


def test_create_and_list(client: TestClient) -> None:
    res = client.post("/clients", json=NEW_CLIENT)
    assert res.status_code == 201
    created = res.json()
    assert created["name"] == "ACME"
    assert "owner_id" not in created  # jamais exposé

    res = client.get("/clients")
    assert res.status_code == 200
    assert [c["id"] for c in res.json()] == [created["id"]]


def test_create_rejects_invalid_email(client: TestClient) -> None:
    res = client.post("/clients", json={**NEW_CLIENT, "email": "pas-un-email"})
    assert res.status_code == 422


def test_create_rejects_empty_name(client: TestClient) -> None:
    res = client.post("/clients", json={**NEW_CLIENT, "name": ""})
    assert res.status_code == 422


def test_get_unknown_client_returns_404(client: TestClient) -> None:
    assert client.get(f"/clients/{uuid4()}").status_code == 404


def test_update_client(client: TestClient) -> None:
    created = client.post("/clients", json=NEW_CLIENT).json()
    res = client.patch(f"/clients/{created['id']}", json={"company": "ACME SA"})
    assert res.status_code == 200
    assert res.json()["company"] == "ACME SA"
    assert res.json()["name"] == "ACME"  # les autres champs ne bougent pas


def test_update_with_no_field_returns_400(client: TestClient) -> None:
    created = client.post("/clients", json=NEW_CLIENT).json()
    assert client.patch(f"/clients/{created['id']}", json={}).status_code == 400


def test_delete_client(client: TestClient) -> None:
    created = client.post("/clients", json=NEW_CLIENT).json()
    assert client.delete(f"/clients/{created['id']}").status_code == 204
    assert client.get(f"/clients/{created['id']}").status_code == 404


def test_delete_client_with_invoices_returns_409(client: TestClient, repo) -> None:
    created = client.post("/clients", json=NEW_CLIENT).json()
    repo.with_invoices.add(created["id"])
    assert client.delete(f"/clients/{created['id']}").status_code == 409
