from __future__ import annotations

import os
import re

import httpx

# Per ASI:One's public docs: OpenAI-compatible chat completions API.
ASI1_BASE_URL = "https://api.asi1.ai/v1"
ASI1_MODEL = "asi1-mini"

_SYSTEM_PROMPT = (
    "You extract a single numeric price offer from a buyer's message in a price "
    "negotiation. Respond with ONLY the number (digits, optionally with a decimal "
    "point; no currency symbols, words, or punctuation) if the message states a "
    "specific numeric offer. If the message does not contain a specific numeric "
    "price offer, respond with exactly the literal word: null"
)

# Safety net for when the model doesn't follow the "just the number" instruction.
_NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")


class Asi1ConfigurationError(RuntimeError):
    """Raised when Asi1OfferExtractor.extract() runs without an ASI:One API key.

    Constructing Asi1OfferExtractor without a key is allowed (e.g. building a
    ShopAgent at import time before secrets are loaded) — this only fires once
    a call is actually attempted, per Spec 004.
    """


class Asi1OfferExtractor:
    """Production OfferExtractor (Spec 004), backed by ASI:One's chat completions API.

    Structurally implements the same OfferExtractor protocol as
    agents/offer_extraction.py's RegexOfferExtractor — `extract(text) -> float | None`
    — so it drops into `ShopAgent(extractor=Asi1OfferExtractor())` with no other
    changes required.

    Not live-tested: no ASI:One account/API key exists yet. Verified here against
    a mocked HTTP layer (agents/tests/test_asi1_offer_extractor.py); needs a smoke
    test against the real endpoint once ASI1_API_KEY is available.
    """

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = ASI1_BASE_URL,
        model: str = ASI1_MODEL,
        timeout: float = 10.0,
    ) -> None:
        self._api_key = api_key
        self._base_url = base_url
        self._model = model
        self._timeout = timeout

    def _resolve_api_key(self) -> str:
        api_key = self._api_key or os.environ.get("ASI1_API_KEY")
        if not api_key:
            raise Asi1ConfigurationError(
                "ASI1_API_KEY is not set. Export the ASI1_API_KEY environment "
                "variable (or pass api_key= to Asi1OfferExtractor) before using "
                "this extractor."
            )
        return api_key

    def extract(self, text: str) -> float | None:
        api_key = self._resolve_api_key()

        response = httpx.post(
            f"{self._base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": self._model,
                "temperature": 0,
                "messages": [
                    {"role": "system", "content": _SYSTEM_PROMPT},
                    {"role": "user", "content": text},
                ],
            },
            timeout=self._timeout,
        )
        response.raise_for_status()

        raw = response.json()["choices"][0]["message"]["content"]
        return self._parse_response(raw)

    @staticmethod
    def _parse_response(raw: str) -> float | None:
        cleaned = raw.strip()
        if cleaned.lower() == "null":
            return None

        try:
            return float(cleaned)
        except ValueError:
            pass

        match = _NUMBER_RE.search(cleaned.replace(",", ""))
        if match:
            return float(match.group())
        return None
