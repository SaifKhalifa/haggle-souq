from datetime import datetime

import pytest

from bureau_runner import load_personas
from offer_extraction import RegexOfferExtractor
from shop_agent import IncomingMessage, ShopAgent, format_price

# Fixed clock outside every persona's closing-softening window, so behavior
# (including the-closing-time-softy's) is deterministic regardless of wall-clock time.
_FIXED_NOW = datetime(2024, 1, 1, 10, 0, 0)


def _agent(persona) -> ShopAgent:
    return ShopAgent(persona, now_fn=lambda: _FIXED_NOW)


def _send(agent: ShopAgent, session_id: str, text: str):
    return agent.handle_incoming(
        IncomingMessage(text=text, sender_id="buyer-1", session_id=session_id)
    )


@pytest.fixture(params=load_personas(), ids=lambda p: p.id)
def persona(request):
    return request.param


def test_all_four_personas_load_with_distinct_ids():
    personas = load_personas()
    assert len(personas) == 4
    assert len({p.id for p in personas}) == 4


def test_offer_extractor_handles_common_formats():
    extractor = RegexOfferExtractor()
    assert extractor.extract("220") == 220.0
    assert extractor.extract("$220") == 220.0
    assert extractor.extract("I'll do 220") == 220.0
    assert extractor.extract("how about two twenty") is None


def test_unparseable_offer_asks_for_clarification(persona):
    agent = _agent(persona)
    reply = _send(agent, "s1", "how about a fair price")
    assert reply.outcome == "CLARIFY"
    assert agent.sessions["s1"].round == 0


def test_clarify_message_is_in_the_persona_s_own_voice(persona):
    # The clarify reply used to be a single hardcoded English line for every
    # shop; it now goes through the same renderer as every other outcome, so
    # each persona's own "clarify" flavor line is used instead (bilingual-
    # natural-replies work: Asi1ResponseRenderer is the production renderer
    # that replaces this template entirely once deployed to Agentverse).
    agent = _agent(persona)
    reply = _send(agent, "s1", "how about a fair price")
    assert reply.agent_message == persona.flavor_templates["clarify"]


def test_shop_holds_floor_price(persona):
    agent = _agent(persona)
    reply = _send(agent, "s1", str(persona.floor_price - 1))
    assert reply.outcome == "REJECTED"


def test_shop_accepts_list_price_immediately(persona):
    agent = _agent(persona)
    reply = _send(agent, "s1", str(persona.list_price))
    assert reply.outcome == "ACCEPTED"
    assert reply.agent_message  # in-character flavor text is present


def test_shop_counters_reasonable_midpoint_offer(persona):
    agent = _agent(persona)
    midpoint = (persona.floor_price + persona.list_price) / 2
    reply = _send(agent, "s1", str(midpoint))
    assert reply.outcome == "COUNTERED"
    assert reply.current_ask is not None
    assert persona.floor_price <= reply.current_ask < persona.list_price


def test_countered_price_is_rounded_for_display(persona):
    # Regression: the concession curve produces long floats (e.g.
    # 212.55815385667682) — both the numeric field and the interpolated
    # flavor text must show a display-rounded, "220" not "220.0"-style price,
    # not raw float noise.
    agent = _agent(persona)
    midpoint = (persona.floor_price + persona.list_price) / 2
    reply = _send(agent, "s1", str(midpoint))
    assert reply.current_ask == round(reply.current_ask, 2)
    assert format_price(reply.current_ask) in reply.agent_message


def test_accepted_whole_number_price_has_no_trailing_zero(persona):
    agent = _agent(persona)
    reply = _send(agent, "s1", str(persona.list_price))
    assert reply.outcome == "ACCEPTED"
    assert ".0" not in reply.agent_message


def test_persistent_lowball_eventually_walks_away(persona):
    agent = _agent(persona)
    lowball = persona.floor_price - 1
    outcome = None
    for _ in range(persona.max_rounds + 1):
        outcome = _send(agent, "s1", str(lowball)).outcome
    assert outcome == "WALKED_AWAY"


def test_sessions_are_independent_per_session_id(persona):
    agent = _agent(persona)
    _send(agent, "session-a", str(persona.floor_price - 1))
    reply_b = _send(agent, "session-b", str(persona.list_price))
    assert agent.sessions["session-a"].round == 1
    assert reply_b.outcome == "ACCEPTED"
    assert agent.sessions["session-b"].round == 0
