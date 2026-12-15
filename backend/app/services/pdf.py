from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, select_autoescape
from weasyprint import HTML
from weasyprint.urls import URLFetcher

from app.config import settings

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"

CURRENCY_SYMBOLS = {"EUR": "€", "USD": "$", "GBP": "£", "MAD": "DH"}


def format_money(cents: int, currency: str = "EUR") -> str:
    """12345 -> '123,45 €' (sans float : division entière)."""
    sign = "-" if cents < 0 else ""
    units, rest = divmod(abs(cents), 100)
    units_str = f"{units:,}".replace(",", " ")  # espace fine insécable
    return f"{sign}{units_str},{rest:02d} {CURRENCY_SYMBOLS.get(currency, currency)}"


def format_qty(value: Any) -> str:
    return f"{Decimal(str(value)).normalize():f}".replace(".", ",")


def format_percent(basis_points: int) -> str:
    return format_qty(Decimal(basis_points) / 100) + " %"


def format_date_fr(value: Any) -> str:
    d = value if isinstance(value, date) else date.fromisoformat(str(value)[:10])
    return d.strftime("%d/%m/%Y")


_env = Environment(
    loader=FileSystemLoader(TEMPLATES_DIR),
    autoescape=select_autoescape(["html"]),
)
_env.filters.update(
    money=format_money, qty=format_qty, percent=format_percent, date_fr=format_date_fr
)


def render_invoice_html(invoice: dict[str, Any], profile: dict[str, Any] | None) -> str:
    tax = invoice["total"] - (invoice["subtotal"] - invoice["discount"])
    return _env.get_template("invoice.html").render(invoice=invoice, profile=profile or {}, tax=tax)


class SupabaseOnlyFetcher(URLFetcher):
    """N'autorise que les images du Storage Supabase (pas d'accès au réseau interne)."""

    def fetch(self, url: str, headers: Any = None) -> Any:
        if not url.startswith(f"{settings.supabase_url}/storage/"):
            raise ValueError(f"URL non autorisée dans le PDF : {url}")
        return super().fetch(url, headers)


def render_invoice_pdf(invoice: dict[str, Any], profile: dict[str, Any] | None) -> bytes:
    fetcher = SupabaseOnlyFetcher(allow_redirects=False)
    html = HTML(string=render_invoice_html(invoice, profile), url_fetcher=fetcher)
    return html.write_pdf()
