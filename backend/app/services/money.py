"""Calculs de montants. Tout est en centimes (int), jamais en float."""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal


def _round_cents(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def line_amount(quantity: Decimal, unit_price: int) -> int:
    """Montant d'une ligne : quantité (peut être 1.5) x prix unitaire en centimes."""
    return _round_cents(quantity * unit_price)


@dataclass(frozen=True)
class Totals:
    subtotal: int
    discount: int
    tax: int
    total: int


def compute_totals(amounts: list[int], tax_rate: int, discount: int) -> Totals:
    """tax_rate est en points de base : 2000 = 20 %. La remise s'applique avant la taxe."""
    subtotal = sum(amounts)
    if discount > subtotal:
        raise ValueError("La remise ne peut pas dépasser le sous-total")
    taxable = subtotal - discount
    tax = _round_cents(Decimal(taxable) * tax_rate / 10000)
    return Totals(subtotal=subtotal, discount=discount, tax=tax, total=taxable + tax)
