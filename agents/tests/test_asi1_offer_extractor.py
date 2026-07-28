from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from asi1_offer_extractor import ASI1_BASE_URL, Asi1ConfigurationError, Asi1OfferExtractor


def _mock_response(content: str) -> MagicMock:
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {"choices": [{"message": {"content": content}}]}
    return response


def test_missing_api_key_raises_at_call_time_not_construction(monkeypatch):
    monkeypatch.delenv("ASI1_API_KEY", raising=False)
    extractor = Asi1OfferExtractor()  # constructing without a key must not raise

    with pytest.raises(Asi1ConfigurationError):
        extractor.extract("I'll give you 220")


@patch("asi1_offer_extractor.httpx.post")
def test_request_is_constructed_with_url_auth_header_and_prompt(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("220")

    extractor = Asi1OfferExtractor()
    result = extractor.extract("I'll give you 220 bucks")

    assert result == 220.0

    args, kwargs = mock_post.call_args
    assert args[0] == f"{ASI1_BASE_URL}/chat/completions"
    assert kwargs["headers"]["Authorization"] == "Bearer test-key"

    payload = kwargs["json"]
    assert payload["messages"][0]["role"] == "system"
    assert "null" in payload["messages"][0]["content"]
    assert payload["messages"][1] == {"role": "user", "content": "I'll give you 220 bucks"}


@patch("asi1_offer_extractor.httpx.post")
def test_normal_numeric_response_parses_correctly(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("  180  ")

    extractor = Asi1OfferExtractor()
    assert extractor.extract("how about 180") == 180.0


@patch("asi1_offer_extractor.httpx.post")
def test_null_response_returns_none(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("null")

    extractor = Asi1OfferExtractor()
    assert extractor.extract("just browsing, thanks") is None


@patch("asi1_offer_extractor.httpx.post")
def test_response_wrapped_in_extra_text_falls_back_to_regex(mock_post, monkeypatch):
    monkeypatch.setenv("ASI1_API_KEY", "test-key")
    mock_post.return_value = _mock_response("Sure, the offer is 220 dollars total.")

    extractor = Asi1OfferExtractor()
    assert extractor.extract("what about 220 dollars") == 220.0


@patch("asi1_offer_extractor.httpx.post")
def test_explicit_api_key_takes_precedence_over_env(mock_post, monkeypatch):
    monkeypatch.delenv("ASI1_API_KEY", raising=False)
    mock_post.return_value = _mock_response("150")

    extractor = Asi1OfferExtractor(api_key="explicit-key")
    assert extractor.extract("150") == 150.0

    _, kwargs = mock_post.call_args
    assert kwargs["headers"]["Authorization"] == "Bearer explicit-key"
