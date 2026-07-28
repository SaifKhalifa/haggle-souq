from __future__ import annotations

import re
from typing import Protocol


class OfferExtractor(Protocol):
    def extract(self, text: str) -> float | None: ...


_NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")


class RegexOfferExtractor:
    """Pulls the first plausible numeric value out of free text.

    Good enough for local dev/testing and the local bridge transport (Spec 003).
    Production natural-language understanding is handled by Asi1OfferExtractor
    (Spec 004), wired once ASI:One access is available.
    """

    def extract(self, text: str) -> float | None:
        cleaned = text.replace(",", "")
        match = _NUMBER_RE.search(cleaned)
        if not match:
            return None
        return float(match.group())
