from fastapi.testclient import TestClient

import pytest

import local_bridge
from bureau_runner import load_personas

client = TestClient(local_bridge.app)

_PERSONAS_BY_ID = {p.id: p for p in load_personas()}


@pytest.fixture(params=["the-fair-broker", "the-stubborn-merchant"])
def persona(request):
    return _PERSONAS_BY_ID[request.param]


def _start(shop_id: str) -> dict:
    response = client.post(f"/shops/{shop_id}/sessions")
    assert response.status_code == 200
    return response.json()


def _offer(shop_id: str, session_id: str, text: str) -> dict:
    response = client.post(
        f"/shops/{shop_id}/sessions/{session_id}/offers", json={"text": text}
    )
    assert response.status_code == 200
    return response.json()


def test_start_session_returns_list_price_as_opening_ask(persona):
    started = _start(persona.id)
    assert started["openingAsk"] == persona.list_price
    assert started["sessionId"]
    assert persona.name in started["greeting"]


def test_offer_at_list_price_is_accepted(persona):
    started = _start(persona.id)
    reply = _offer(persona.id, started["sessionId"], str(persona.list_price))
    assert reply["outcome"] == "ACCEPTED"
    assert reply["currentAsk"] == persona.list_price
    assert reply["agentMessage"]


def test_lowball_offer_is_rejected(persona):
    started = _start(persona.id)
    reply = _offer(persona.id, started["sessionId"], str(persona.floor_price - 1))
    assert reply["outcome"] == "REJECTED"


def test_midpoint_offer_is_countered(persona):
    started = _start(persona.id)
    midpoint = (persona.floor_price + persona.list_price) / 2
    reply = _offer(persona.id, started["sessionId"], str(midpoint))
    assert reply["outcome"] == "COUNTERED"
    assert reply["currentAsk"] is not None
    assert persona.floor_price <= reply["currentAsk"] < persona.list_price


def test_persistent_lowball_eventually_walks_away(persona):
    started = _start(persona.id)
    session_id = started["sessionId"]
    lowball = persona.floor_price - 1
    outcome = None
    for _ in range(persona.max_rounds + 1):
        outcome = _offer(persona.id, session_id, str(lowball))["outcome"]
    assert outcome == "WALKED_AWAY"


def test_unparseable_offer_is_surfaced_as_countered_clarify(persona):
    started = _start(persona.id)
    reply = _offer(persona.id, started["sessionId"], "how about a fair price")
    assert reply["outcome"] == "COUNTERED"
    assert reply["round"] == 0
    assert reply["currentAsk"] == persona.list_price


def test_unknown_shop_returns_404():
    response = client.post("/shops/does-not-exist/sessions")
    assert response.status_code == 404


def test_buyer_id_is_threaded_through_to_the_session(persona):
    started = _start(persona.id)
    session_id = started["sessionId"]
    response = client.post(
        f"/shops/{persona.id}/sessions/{session_id}/offers",
        json={"text": "150", "buyerId": "test-buyer-42"},
    )
    assert response.status_code == 200
    shop_agent = local_bridge.shop_agents[persona.id]
    assert shop_agent.sessions[session_id].buyer_id == "test-buyer-42"


def _fake_shop_document(persona_id: str, name: str, list_price: float) -> dict:
    return {"personaId": persona_id, "name": name, "listings": [{"listPrice": list_price}]}


def test_dynamic_shop_negotiates_at_its_own_price(monkeypatch):
    """A visitor-created shop (spec 005) isn't in the static persona files at all —
    the bridge must fetch it from Firestore and derive a persona for it on the fly."""
    monkeypatch.setattr(
        local_bridge,
        "_fetch_shop_document",
        lambda shop_id: _fake_shop_document("the-fair-broker", "A New Stall", 100.0),
    )

    started = _start("dynamic-shop-1")
    assert started["openingAsk"] == 100.0
    assert "A New Stall" in started["greeting"]

    template = _PERSONAS_BY_ID["the-fair-broker"]
    expected_floor = 100.0 * (template.floor_price / template.list_price)

    lowball = _offer("dynamic-shop-1", started["sessionId"], str(expected_floor - 1))
    assert lowball["outcome"] == "REJECTED"


def test_dynamic_shop_agent_is_cached_after_first_lookup(monkeypatch):
    calls = []

    def fake_fetch(shop_id: str):
        calls.append(shop_id)
        return _fake_shop_document("the-generous-trader", "Cached Stall", 50.0)

    monkeypatch.setattr(local_bridge, "_fetch_shop_document", fake_fetch)

    _start("dynamic-shop-2")
    _start("dynamic-shop-2")

    assert calls == ["dynamic-shop-2"]


def test_dynamic_shop_missing_from_firestore_still_404s(monkeypatch):
    monkeypatch.setattr(local_bridge, "_fetch_shop_document", lambda shop_id: None)

    response = client.post("/shops/no-such-dynamic-shop/sessions")
    assert response.status_code == 404


def test_dynamic_shop_with_unknown_persona_id_404s(monkeypatch):
    monkeypatch.setattr(
        local_bridge,
        "_fetch_shop_document",
        lambda shop_id: _fake_shop_document("not-a-real-mentality", "Bad Stall", 50.0),
    )

    response = client.post("/shops/dynamic-shop-bad-persona/sessions")
    assert response.status_code == 404
