"""Runs all four shop agents wired for Agentverse: ASI:One-backed offer
extraction (agents/asi1_offer_extractor.py), ASI:One-backed natural bilingual
reply generation (agents/asi1_response_renderer.py), and the Agent Chat
Protocol (agents/chat_protocol_adapter.py), connected to Agentverse via a
mailbox rather than a public endpoint. See docs/agentverse-setup.md.

Requires ASI1_API_KEY to be set. Run one process per shop (each needs its own
mailbox registration), selecting the shop with SHOP_ID:

    SHOP_ID=the-stubborn-merchant ASI1_API_KEY=... python agentverse_runner.py
"""

from __future__ import annotations

import os
import sys

from asi1_offer_extractor import Asi1OfferExtractor
from asi1_response_renderer import Asi1ResponseRenderer
from bureau_runner import load_personas
from chat_protocol_adapter import register_chat_protocol
from shop_agent import ShopAgent


def main() -> None:
    shop_id = os.environ.get("SHOP_ID")
    if not shop_id:
        sys.exit("Set SHOP_ID to one of the personas in agents/personas/ (see docs/agentverse-setup.md).")

    persona = next((p for p in load_personas() if p.id == shop_id), None)
    if persona is None:
        sys.exit(f"No persona found for SHOP_ID={shop_id!r}.")

    shop_agent = ShopAgent(
        persona,
        extractor=Asi1OfferExtractor(),
        renderer=Asi1ResponseRenderer(),
        mailbox=True,
    )
    register_chat_protocol(shop_agent)

    print(f"Starting {persona.name} ({persona.id}) — address: {shop_agent.agent.address}")
    shop_agent.agent.run()


if __name__ == "__main__":
    main()
