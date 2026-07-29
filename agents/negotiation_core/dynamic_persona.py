from __future__ import annotations

from .persona import PersonaConfig


def derive_persona_for_listing(
    template: PersonaConfig,
    *,
    shop_id: str,
    name: str,
    list_price: float,
) -> PersonaConfig:
    """Builds a listing-specific persona from one of the 4 mentality templates.

    A visitor picks a mentality but sets their own price, so the template's fixed
    floor/list pair can't be reused directly. Carrying over the *ratio* instead
    preserves what the mentality actually means ("how big a discount will I
    ultimately give") at whatever price the store asks (spec 005 research.md §5).
    """
    return PersonaConfig(
        id=shop_id,
        name=name,
        list_price=list_price,
        floor_price=list_price * (template.floor_price / template.list_price),
        stubbornness=template.stubbornness,
        max_rounds=template.max_rounds,
        accept_tolerance=template.accept_tolerance,
        closing_softening=template.closing_softening,
        flavor_templates=template.flavor_templates,
    )
