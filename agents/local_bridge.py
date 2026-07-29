"""Dev-only HTTP bridge between the browser and the negotiation core (Spec 003).

Wraps the same ShopAgent.handle_incoming() the real uagents-based shop agents use,
so local negotiation behaves identically to the eventual Agentverse deployment.
Never deployed; run locally with `uvicorn local_bridge:app --reload --port 8000`.
"""

from __future__ import annotations

import os
import uuid
from typing import Dict, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from asi1_offer_extractor import Asi1OfferExtractor
from asi1_response_renderer import Asi1ResponseRenderer
from bureau_runner import load_personas
from negotiation_core import effective_ask
from offer_extraction import OfferExtractor, RegexOfferExtractor
from response_rendering import ResponseRenderer, TemplateResponseRenderer
from shop_agent import IncomingMessage, ShopAgent, round_price

app = FastAPI(title="Haggle Souq Local Negotiation Bridge")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dev-only opt-in switches (mirrors the split already used everywhere else in
# this codebase: RegexOfferExtractor/TemplateResponseRenderer are free and
# network-free, the ASI:One-backed ones are what's actually deployed to
# Agentverse). Off by default so this bridge and the test suite stay hermetic;
# set RESPONSE_RENDERER=asi1 (with ASI1_API_KEY) to try natural, bilingual
# replies locally before going anywhere near Agentverse/hosting.
_OFFER_EXTRACTOR_MODE = os.getenv("OFFER_EXTRACTOR", "regex")
_RESPONSE_RENDERER_MODE = os.getenv("RESPONSE_RENDERER", "template")


def _build_extractor() -> OfferExtractor:
    return Asi1OfferExtractor() if _OFFER_EXTRACTOR_MODE == "asi1" else RegexOfferExtractor()


def _build_renderer() -> ResponseRenderer:
    return Asi1ResponseRenderer() if _RESPONSE_RENDERER_MODE == "asi1" else TemplateResponseRenderer()


# One ShopAgent per shop_id, built once at startup — sessions live in
# ShopAgent.sessions, keyed by session_id, for the lifetime of this process.
shop_agents: Dict[str, ShopAgent] = {
    persona.id: ShopAgent(persona, extractor=_build_extractor(), renderer=_build_renderer())
    for persona in load_personas()
}


class StartSessionResponse(BaseModel):
    sessionId: str
    openingAsk: float
    greeting: str


class StartSessionRequest(BaseModel):
    buyerId: Optional[str] = None


class OfferRequest(BaseModel):
    text: str
    buyerId: Optional[str] = None


class AgentResponsePayload(BaseModel):
    outcome: str
    agentMessage: str
    currentAsk: Optional[float] = None
    round: int


def _get_shop_agent(shop_id: str) -> ShopAgent:
    shop_agent = shop_agents.get(shop_id)
    if shop_agent is None:
        raise HTTPException(status_code=404, detail=f"Unknown shop: {shop_id}")
    return shop_agent


@app.post("/shops/{shop_id}/sessions", response_model=StartSessionResponse)
def start_session(shop_id: str, body: StartSessionRequest = StartSessionRequest()) -> StartSessionResponse:
    shop_agent = _get_shop_agent(shop_id)
    persona = shop_agent.persona
    return StartSessionResponse(
        sessionId=str(uuid.uuid4()),
        openingAsk=persona.list_price,
        greeting=f"Welcome to {persona.name}. What's your offer?",
    )


@app.post(
    "/shops/{shop_id}/sessions/{session_id}/offers",
    response_model=AgentResponsePayload,
)
def send_offer(shop_id: str, session_id: str, body: OfferRequest) -> AgentResponsePayload:
    shop_agent = _get_shop_agent(shop_id)
    reply = shop_agent.handle_incoming(
        IncomingMessage(text=body.text, sender_id=body.buyerId or "web-buyer", session_id=session_id)
    )

    outcome = reply.outcome
    current_ask = reply.current_ask
    if outcome == "CLARIFY":
        # Not a state in the frontend's NegotiationTransport contract — the
        # negotiation is still open, so surface it as a counter-shaped reply
        # asking the buyer to name a number, holding the current-round ask steady.
        outcome = "COUNTERED"
        session = shop_agent.sessions[session_id]
        current_ask = round_price(effective_ask(shop_agent.persona, session.round, shop_agent.now_fn()))

    return AgentResponsePayload(
        outcome=outcome,
        agentMessage=reply.agent_message,
        currentAsk=current_ask,
        round=reply.round,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("local_bridge:app", host="127.0.0.1", port=8000, reload=True)
