from __future__ import annotations

from typing import Protocol

from negotiation_core import PersonaConfig
from pricing_format import format_price


class ResponseRenderer(Protocol):
    def render(
        self,
        persona: PersonaConfig,
        message_key: str,
        ask: float | None,
        buyer_message: str,
    ) -> str: ...


class TemplateResponseRenderer:
    """Formats a persona's canned `flavor_templates` string for the given outcome.

    Deterministic and network-free — the default for local dev (`local_bridge.py`)
    and every test in this repo, exactly like `RegexOfferExtractor` is the default
    offer extractor. Production (Agentverse) always explicitly uses
    `Asi1ResponseRenderer` instead, for natural, bilingual, in-character replies —
    see `asi1_response_renderer.py`.
    """

    def render(
        self,
        persona: PersonaConfig,
        message_key: str,
        ask: float | None,
        buyer_message: str,
    ) -> str:
        template = persona.flavor_templates.get(message_key, "")
        if ask is None:
            return template
        try:
            formatted = format_price(ask)
            return template.format(ask=formatted, price=formatted)
        except (KeyError, IndexError, ValueError):
            return template
