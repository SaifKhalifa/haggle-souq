from datetime import datetime

import pytest

from negotiation_core import NegotiationSession, NegotiationStatus, base_ask, decide, effective_ask


def _new_session() -> NegotiationSession:
    return NegotiationSession(
        session_id="s1", shop_id="shop-1", listing_id="listing-1", buyer_id="buyer-1"
    )


def test_below_floor_offer_rejected_then_walks_away(stubborn_persona):
    session = _new_session()
    low_offer = stubborn_persona.floor_price - 50

    for expected_round in range(stubborn_persona.max_rounds):
        decision = decide(session, low_offer, stubborn_persona)
        assert decision.outcome == NegotiationStatus.REJECTED
        assert session.round == expected_round + 1

    final_decision = decide(session, low_offer, stubborn_persona)
    assert final_decision.outcome == NegotiationStatus.WALKED_AWAY


@pytest.mark.parametrize("offer_multiplier", [1.0, 1.2])
def test_offer_at_or_above_list_price_accepted_immediately(all_personas, offer_multiplier):
    for persona in all_personas:
        session = _new_session()
        decision = decide(session, persona.list_price * offer_multiplier, persona)
        assert decision.outcome == NegotiationStatus.ACCEPTED
        assert decision.round == 0


def test_ask_non_increasing_with_round(all_personas):
    for persona in all_personas:
        asks = [base_ask(persona, r) for r in range(persona.max_rounds + 1)]
        assert all(a >= b for a, b in zip(asks, asks[1:]))


def test_ask_converges_to_floor_at_max_rounds(all_personas):
    for persona in all_personas:
        assert base_ask(persona, persona.max_rounds) == pytest.approx(persona.floor_price)


def test_stubborn_concedes_less_than_generous(stubborn_persona, generous_persona):
    for round_ in range(1, stubborn_persona.max_rounds):
        stubborn_ask = base_ask(stubborn_persona, round_)
        generous_ask = base_ask(generous_persona, round_)
        assert stubborn_ask >= generous_ask


def test_softening_lowers_ask_inside_window(softens_near_closing_persona):
    persona = softens_near_closing_persona
    round_ = 2
    outside_window = datetime(2024, 1, 1, 10, 0, 0)  # 11h to closing (closing_hour=21)
    inside_window = datetime(2024, 1, 1, 20, 0, 0)  # 1h to closing, within the 3h window

    ask_outside = effective_ask(persona, round_, outside_window)
    ask_inside = effective_ask(persona, round_, inside_window)

    assert ask_outside == pytest.approx(base_ask(persona, round_))
    assert ask_inside < ask_outside


def test_increasing_offers_reach_accepted_before_max_rounds_exhausted(all_personas):
    for persona in all_personas:
        session = _new_session()
        gap = persona.list_price - persona.floor_price
        offers = [persona.floor_price + gap * frac for frac in (0.1, 0.3, 0.5, 0.7, 0.9, 1.0)]

        outcome = None
        for offer in offers:
            decision = decide(session, offer, persona)
            outcome = decision.outcome
            if decision.outcome.is_terminal:
                break

        assert outcome == NegotiationStatus.ACCEPTED
        assert session.round <= persona.max_rounds


def test_persona_rejects_list_price_not_greater_than_floor():
    from negotiation_core import PersonaConfig

    with pytest.raises(ValueError):
        PersonaConfig(
            id="broken",
            name="Broken Persona",
            floor_price=300.0,
            list_price=300.0,
            stubbornness=0.5,
            max_rounds=5,
        )
