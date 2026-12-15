import pytest
from fastapi.testclient import TestClient

from app.services.pdf import format_money, render_invoice_html
from tests.test_invoices import invoice_payload


@pytest.fixture
def sent_invoice(api: TestClient, invoice_repo) -> dict:
    client_id = api.post("/clients", json={"name": "ACME", "email": "a@acme.com"}).json()["id"]
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    invoice_repo.rows[inv["id"]]["status"] = "sent"
    return invoice_repo.rows[inv["id"]]


def test_format_money() -> None:
    assert format_money(138000) == "1 380,00 €"
    assert format_money(5, "USD") == "0,05 $"


def test_html_contains_lines_and_total(sent_invoice: dict) -> None:
    html = render_invoice_html(sent_invoice, {"company": "Reda Dev"})
    assert "Développement" in html
    assert "1 380,00 €" in html
    assert "Reda Dev" in html


def test_private_pdf(api: TestClient, sent_invoice: dict) -> None:
    res = api.get(f"/invoices/{sent_invoice['id']}/pdf")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert res.content.startswith(b"%PDF")


def test_public_invoice_by_token(api: TestClient, sent_invoice: dict) -> None:
    res = api.get(f"/public/invoices/{sent_invoice['public_token']}")
    assert res.status_code == 200
    body = res.json()
    assert body["number"] == sent_invoice["number"]
    assert body["issuer"]["company"] == "Reda Dev"
    # Aucun identifiant interne exposé
    assert "id" not in body and "owner_id" not in body and "client_id" not in body


def test_public_pdf(api: TestClient, sent_invoice: dict) -> None:
    res = api.get(f"/public/invoices/{sent_invoice['public_token']}/pdf")
    assert res.status_code == 200
    assert res.content.startswith(b"%PDF")


def test_public_unknown_or_malformed_token_returns_404(api: TestClient) -> None:
    assert api.get("/public/invoices/" + "a" * 48).status_code == 404
    assert api.get("/public/invoices/../../etc").status_code == 404


def test_draft_is_never_public(api: TestClient, invoice_repo) -> None:
    client_id = api.post("/clients", json={"name": "B", "email": "b@b.com"}).json()["id"]
    inv = api.post("/invoices", json=invoice_payload(client_id)).json()
    token = invoice_repo.rows[inv["id"]]["public_token"]
    assert api.get(f"/public/invoices/{token}").status_code == 404


def test_pdf_ignores_logo_outside_supabase_storage(sent_invoice: dict) -> None:
    from app.services.pdf import render_invoice_pdf

    # Une URL interne ne doit pas être téléchargée : le PDF est quand même généré, sans l'image
    pdf = render_invoice_pdf(sent_invoice, {"logo_url": "http://169.254.169.254/latest"})
    assert pdf.startswith(b"%PDF")
