"""Statistiques du tableau de bord, calculées à partir de la liste des factures."""

from datetime import date
from typing import Any

BUCKETS = {"paid": "paid", "sent": "pending", "overdue": "overdue"}


MONTHS = 12


def last_months(today: date, count: int = MONTHS) -> list[str]:
    """Les `count` derniers mois, du plus ancien au mois courant : ["2026-01", ..., "2026-12"]."""
    months: list[str] = []
    year, month = today.year, today.month
    for _ in range(count):
        months.append(f"{year:04d}-{month:02d}")
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return months[::-1]


def monthly_paid(invoices: list[dict[str, Any]], today: date) -> list[dict[str, Any]]:
    """Total encaissé par mois (date de paiement), par devise, sur les 12 derniers mois."""
    months = last_months(today)
    by_currency: dict[str, dict[str, int]] = {}
    for inv in invoices:
        if inv["status"] != "paid":
            continue
        # Date du paiement ; à défaut (données anciennes), date d'émission
        when = str(inv.get("paid_at") or inv.get("issue_date") or "")[:7]
        if when not in months:
            continue
        per_month = by_currency.setdefault(inv["currency"], dict.fromkeys(months, 0))
        per_month[when] += inv["total"]
    return [
        {"currency": cur, "months": [{"month": m, "paid": v} for m, v in values.items()]}
        for cur, values in sorted(by_currency.items())
    ]


def compute_stats(
    invoices: list[dict[str, Any]], recent: int = 5, today: date | None = None
) -> dict[str, Any]:
    """Montants par devise (on n'additionne jamais des euros et des dirhams)."""
    by_currency: dict[str, dict[str, int]] = {}
    counts = {"draft": 0, "sent": 0, "paid": 0, "overdue": 0, "cancelled": 0}

    for inv in invoices:
        counts[inv["status"]] = counts.get(inv["status"], 0) + 1
        bucket = BUCKETS.get(inv["status"])
        if bucket is None:  # brouillons et annulées ne comptent pas dans les montants
            continue
        totals = by_currency.setdefault(
            inv["currency"], {"invoiced": 0, "paid": 0, "pending": 0, "overdue": 0}
        )
        totals["invoiced"] += inv["total"]
        totals[bucket] += inv["total"]

    latest = sorted(invoices, key=lambda i: i["created_at"], reverse=True)[:recent]
    return {
        "totals": [{"currency": cur, **values} for cur, values in sorted(by_currency.items())],
        "counts": counts,
        "recent": latest,
        "monthly": monthly_paid(invoices, today or date.today()),
    }
