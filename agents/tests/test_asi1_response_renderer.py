from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from asi1_offer_extractor import Asi1ConfigurationError
from asi1_response_renderer import ASI1_BASE_URL, Asi1ResponseRenderer
from negotiation_core import PersonaConfig


def _persona() -> PersonaConfig:
    return PersonaConfig(
        id="the-generous-trader",
        name="The Generous Trader",
        floor_price=120.0,
        list_price=220.0,
        stubbornness=0.15,
        max_rounds=6,
        accept_tolerance=0.05,
        flavor_templates={
            "counter": "For you, my friend, {ask}!",
            "accept": "Deal! {price}, and may it bring you joy.",
            "reject_below_floor": "Ah, even I have limits, habibi. A little more?",
            "walk_away": "I wish I could, but I'd be losing money at that price.",
            "clarify": "Tell me a number, habibi, any number!",
        },
    )


def _mock_response(content: str) -> MagicMock:
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {"choices": [{"message": {"content": content}}]}
    return response


def test_missing_api_key_raises_at_call_time_not_construction(monkeypatch):
    monkeypatch.delenv("ASI1_API_KEY", raising=False)
    renderer = Asi1ResponseRenderer()  # constructing without a key must not raise

    with pytest.raises(Asi1ConfigurationError):
        renderer.render(_persona(), "counter", 199.0, "how about 180")


@patch("asi1_response_renderer.httpx.post")
def test_request_includes_url_auth_header_and_buyer_language_instruction(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("For you, 200!")

    renderer = Asi1ResponseRenderer()
    result = renderer.render(_persona(), "counter", 200.0, "بكم توافق؟")

    assert result == "For you, 200!"

    args, kwargs = mock_post.call_args
    assert args[0] == f"{ASI1_BASE_URL}/chat/completions"
    assert kwargs["headers"]["Authorization"] == "Bearer test-key"

    payload = kwargs["json"]
    system_message = payload["messages"][0]
    assert system_message["role"] == "system"
    assert "same language" in system_message["content"]
    assert "floor price" in system_message["content"]

    user_message = payload["messages"][1]
    assert user_message["role"] == "user"
    assert "بكم توافق؟" in user_message["content"]
    assert "The Generous Trader" in user_message["content"]
    assert "200" in user_message["content"]


@patch("asi1_response_renderer.httpx.post")
def test_clarify_situation_never_states_a_price(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("Tell me a number!")

    renderer = Asi1ResponseRenderer()
    renderer.render(_persona(), "clarify", None, "what's a good deal?")

    _, kwargs = mock_post.call_args
    user_content = kwargs["json"]["messages"][1]["content"]
    assert "didn't include a clear price" in user_content


@patch("asi1_response_renderer.httpx.post")
def test_response_is_stripped_of_surrounding_whitespace_and_quotes(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response('  "Deal, 220!"  ')

    renderer = Asi1ResponseRenderer()
    result = renderer.render(_persona(), "accept", 220.0, "220")

    assert result == "Deal, 220!"


@patch("asi1_response_renderer.httpx.post")
def test_explicit_api_key_takes_precedence_over_env(mock_post, monkeypatch):
    monkeypatch.delenv("ASI1_API_KEY", raising=False)
    mock_post.return_value = _mock_response("Deal!")

    renderer = Asi1ResponseRenderer(api_key="explicit-key")
    renderer.render(_persona(), "accept", 220.0, "220")

    _, kwargs = mock_post.call_args
    assert kwargs["headers"]["Authorization"] == "Bearer explicit-key"
