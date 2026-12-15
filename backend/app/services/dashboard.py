"""Statistiques du tableau de bord, calculées à partir de la liste des factures."""

from typing import Any

BUCKETS = {"paid": "paid", "sent": "pending", "overdue": "overdue"}


def compute_stats(invoices: list[dict[str, Any]], recent: int = 5) -> dict[str, Any]:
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
    }
