from __future__ import annotations

import json
from pathlib import Path

from uagents import Bureau

from negotiation_core import PersonaConfig
from shop_agent import ShopAgent

PERSONAS_DIR = Path(__file__).parent / "personas"


def load_personas() -> list[PersonaConfig]:
    personas = []
    for path in sorted(PERSONAS_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        personas.append(PersonaConfig(**data))
    return personas


def build_shop_agents() -> dict[str, ShopAgent]:
    return {persona.id: ShopAgent(persona) for persona in load_personas()}


def build_bureau() -> tuple[Bureau, dict[str, ShopAgent]]:
    shop_agents = build_shop_agents()
    bureau = Bureau()
    for shop_agent in shop_agents.values():
        bureau.add(shop_agent.agent)
    return bureau, shop_agents


if __name__ == "__main__":
    bureau, shop_agents = build_bureau()
    print(f"Starting bureau with shops: {', '.join(shop_agents)}")
    bureau.run()
