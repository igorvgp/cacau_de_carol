"""Regras de calculo do Cacau de Carol.

Ponto importante: o peso e sempre uma ESTIMATIVA.
Como o usuario optou por padronizar tudo em gramas, usamos a aproximacao
1 g = 1 ml = 1 unidade apenas para estimar o peso total. O peso final da
receita pode (e deve) ser ajustado manualmente na interface.
"""


def compute_unit_price(package_price: float, package_quantity: float) -> float:
    """Preco por unidade de medida (g, ml ou un)."""
    if not package_quantity:
        return 0.0
    return float(package_price) / float(package_quantity)


def to_grams(quantity: float, unit: str) -> float:
    """Estimativa de peso em gramas (aproximacao 1:1 entre g, ml e un)."""
    return float(quantity)


def round_money(value: float) -> float:
    return round(float(value) + 1e-9, 2)
