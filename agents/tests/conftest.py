import pytest

from negotiation_core import ClosingSoftening, PersonaConfig

FLAVOR = {
    "counter": "Let's meet closer to {ask}.",
    "accept": "Deal, {price} it is.",
    "reject_below_floor": "That's below what I can do.",
    "walk_away": "I don't think we'll come to an agreement today.",
}


@pytest.fixture
def stubborn_persona() -> PersonaConfig:
    return PersonaConfig(
        id="the-stubborn-merchant",
        name="The Stubborn Merchant",
        floor_price=200.0,
        list_price=400.0,
        stubbornness=0.9,
        max_rounds=5,
        accept_tolerance=0.02,
        flavor_templates=FLAVOR,
    )


@pytest.fixture
def generous_persona() -> PersonaConfig:
    return PersonaConfig(
        id="the-generous-uncle",
        name="The Generous Uncle",
        floor_price=200.0,
        list_price=400.0,
        stubbornness=0.1,
        max_rounds=5,
        accept_tolerance=0.05,
        flavor_templates=FLAVOR,
    )


@pytest.fixture
def softens_near_closing_persona() -> PersonaConfig:
    return PersonaConfig(
        id="the-closing-time-softy",
        name="The Closing-Time Softy",
        floor_price=200.0,
        list_price=400.0,
        stubbornness=0.5,
        max_rounds=5,
        accept_tolerance=0.02,
        closing_softening=ClosingSoftening(
            enabled=True,
            closing_hour=21,
            softening_start_hours_before=3.0,
            softening_strength=0.6,
        ),
        flavor_templates=FLAVOR,
    )


@pytest.fixture
def all_personas(stubborn_persona, generous_persona, softens_near_closing_persona):
    return [stubborn_persona, generous_persona, softens_near_closing_persona]
