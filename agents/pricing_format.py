from __future__ import annotations


def round_price(value: float | None) -> float | None:
    """Rounds a price to the nearest cent for display.

    The concession curve produces long floats (e.g. 212.55815385667682);
    negotiation_core keeps full precision internally since each round's ask is
    computed independently from persona params, not from a prior displayed
    value, so rounding here only affects presentation, never the math.
    """
    return value if value is None else round(value, 2)


def format_price(value: float) -> str:
    """Formats a display price without a spurious trailing '.0' (e.g. 220.0 -> '220',
    212.56 -> '212.56'). `g` trims trailing zeros; 6 significant digits comfortably
    covers this marketplace's price range."""
    return f"{value:g}"
