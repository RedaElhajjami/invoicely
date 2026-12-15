from decimal import Decimal

import pytest

from app.services.money import compute_totals, line_amount


def test_line_amount_integer_quantity() -> None:
    assert line_amount(Decimal("3"), 15000) == 45000  # 3 x 150,00 €


def test_line_amount_decimal_quantity_rounds_half_up() -> None:
    assert line_amount(Decimal("1.5"), 333) == 500  # 499,5 -> 500 centimes


def test_totals_with_tax_and_discount() -> None:
    totals = compute_totals([100000, 50000], tax_rate=2000, discount=10000)
    assert totals.subtotal == 150000
    assert totals.tax == 28000  # 20 % de 1400,00 €
    assert totals.total == 168000


def test_totals_without_tax() -> None:
    assert compute_totals([1234], tax_rate=0, discount=0).total == 1234


def test_tax_is_rounded_to_the_cent() -> None:
    # 5,5 % de 9,99 € = 0,54945 € -> 0,55 €
    assert compute_totals([999], tax_rate=550, discount=0).tax == 55


def test_discount_cannot_exceed_subtotal() -> None:
    with pytest.raises(ValueError):
        compute_totals([1000], tax_rate=0, discount=2000)
