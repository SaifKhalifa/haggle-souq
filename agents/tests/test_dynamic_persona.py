import pytest

from negotiation_core import PersonaConfig, derive_persona_for_listing


@pytest.fixture
def broker_template() -> PersonaConfig:
    return PersonaConfig(
        id="the-fair-broker",
        name="The Fair Broker",
        floor_price=300.0,
        list_price=420.0,
        stubbornness=0.45,
        max_rounds=5,
        accept_tolerance=0.03,
        flavor_templates={"counter": "A fair counter: {ask}."},
    )


def test_floor_to_list_ratio_is_preserved(broker_template):
    derived = derive_persona_for_listing(
        broker_template, shop_id="new-shop", name="A New Stall", list_price=100.0
    )

    assert derived.list_price == 100.0
    assert derived.floor_price == pytest.approx(100.0 * (300.0 / 420.0))
    assert derived.floor_price / derived.list_price == pytest.approx(
        broker_template.floor_price / broker_template.list_price
    )


def test_identity_fields_come_from_the_listing_not_the_template(broker_template):
    derived = derive_persona_for_listing(
        broker_template, shop_id="new-shop", name="A New Stall", list_price=100.0
    )

    assert derived.id == "new-shop"
    assert derived.name == "A New Stall"


def test_behavioral_fields_pass_through_unchanged(
    broker_template, softens_near_closing_persona
):
    for template in (broker_template, softens_near_closing_persona):
        derived = derive_persona_for_listing(
            template, shop_id="new-shop", name="A New Stall", list_price=77.5
        )

        assert derived.stubbornness == template.stubbornness
        assert derived.max_rounds == template.max_rounds
        assert derived.accept_tolerance == template.accept_tolerance
        assert derived.closing_softening == template.closing_softening
        assert derived.flavor_templates == template.flavor_templates


def test_derived_persona_stays_valid_at_small_prices(broker_template):
    derived = derive_persona_for_listing(
        broker_template, shop_id="new-shop", name="A New Stall", list_price=1.0
    )

    assert derived.floor_price > 0
    assert derived.list_price > derived.floor_price
