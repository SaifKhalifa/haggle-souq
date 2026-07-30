"""Dev-only HTTP bridge between the browser and the negotiation core (Spec 003).

Wraps the same ShopAgent.handle_incoming() the real uagents-based shop agents use,
so local negotiation behaves identically to the eventual Agentverse deployment.
Never deployed; run locally with `uvicorn local_bridge:app --reload --port 8000`.
"""

from __future__ import annotations

import asyncio
import os
import uuid
from typing import Any, Dict, Optional
from urllib.parse import quote

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from asi1_offer_extractor import Asi1OfferExtractor
from asi1_response_renderer import Asi1ResponseRenderer
from bureau_runner import load_personas
from negotiation_core import derive_persona_for_listing, effective_ask
from offer_extraction import OfferExtractor, RegexOfferExtractor
from response_rendering import ResponseRenderer, TemplateResponseRenderer
from shop_agent import IncomingMessage, ShopAgent, round_price

app = FastAPI(title="Haggle Souq Local Negotiation Bridge")

# Comma-separated list of allowed browser origins. Defaults to the Vite dev
# server only; production sets CORS_ALLOWED_ORIGINS to the deployed frontend's
# origin(s) (e.g. https://haggle-souq.web.app) when running this bridge
# publicly instead of on localhost (see docs/oracle-hosting.md).
_CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ALLOWED_ORIGINS,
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


# The 4 mentality templates, also used as the source config for the 4 static shops.
_persona_templates = {persona.id: persona for persona in load_personas()}

# One ShopAgent per shop_id — the 4 static ones built at startup, visitor-created
# ones added lazily by _build_dynamic_shop_agent(). Sessions live in
# ShopAgent.sessions, keyed by session_id, for the lifetime of this process.
shop_agents: Dict[str, ShopAgent] = {
    persona_id: ShopAgent(persona, extractor=_build_extractor(), renderer=_build_renderer())
    for persona_id, persona in _persona_templates.items()
}

# Visitor-created shops live in Firestore (spec 005). Read over the REST API with
# the same public web API key the browser uses rather than pulling in
# firebase-admin/google-cloud-firestore: this bridge is dev-only, httpx is already
# a dependency, and the `shops` collection is world-readable by its security rules,
# so no service-account credential is needed. Unset => static shops only.
FIRESTORE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "")
FIRESTORE_API_KEY = os.getenv("FIREBASE_API_KEY", "")
FIRESTORE_TIMEOUT_SECONDS = 5.0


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


def _decode_value(value: dict) -> Any:
    """Unwraps one Firestore REST `Value` union into a plain Python value."""
    if "stringValue" in value:
        return value["stringValue"]
    if "integerValue" in value:
        return int(value["integerValue"])
    if "doubleValue" in value:
        return float(value["doubleValue"])
    if "booleanValue" in value:
        return value["booleanValue"]
    if "mapValue" in value:
        return _decode_fields(value["mapValue"].get("fields", {}))
    if "arrayValue" in value:
        return [_decode_value(item) for item in value["arrayValue"].get("values", [])]
    return None


def _decode_fields(fields: dict) -> dict:
    return {key: _decode_value(value) for key, value in fields.items()}


def _fetch_shop_document(shop_id: str) -> Optional[dict]:
    if not FIRESTORE_PROJECT_ID or not FIRESTORE_API_KEY:
        return None

    url = (
        f"https://firestore.googleapis.com/v1/projects/{FIRESTORE_PROJECT_ID}"
        f"/databases/(default)/documents/shops/{quote(shop_id, safe='')}"
    )
    try:
        response = httpx.get(
            url, params={"key": FIRESTORE_API_KEY}, timeout=FIRESTORE_TIMEOUT_SECONDS
        )
    except httpx.HTTPError:
        return None

    if response.status_code != 200:
        return None
    return _decode_fields(response.json().get("fields", {}))


def _build_dynamic_shop_agent(shop_id: str) -> Optional[ShopAgent]:
    """Materializes a visitor-created shop's agent from Firestore, or None if there
    isn't a usable shop document behind this id (contracts/local-bridge-http.md)."""
    document = _fetch_shop_document(shop_id)
    if document is None:
        return None

    template = _persona_templates.get(document.get("personaId"))
    listings = document.get("listings") or []
    if template is None or not listings:
        return None

    # MVP scope: a store negotiates on its first listing — the transport only ever
    # sends shopId on the URL path (contracts/local-bridge-http.md).
    list_price = listings[0].get("listPrice")
    if not isinstance(list_price, (int, float)) or list_price <= 0:
        return None

    persona = derive_persona_for_listing(
        template,
        shop_id=shop_id,
        name=document.get("name") or shop_id,
        list_price=float(list_price),
    )
    # Unlike the 4 static agents (built once at import time, in the main thread),
    # this one is built lazily from inside a request handler. FastAPI/Starlette
    # runs sync `def` routes in a worker thread pool, which has no event loop by
    # default — and uagents.Agent.__init__ needs one to exist. Ensure one before
    # constructing, since this ShopAgent is never actually run as a standalone
    # uagents Agent here (only .handle_incoming() is called directly).
    try:
        asyncio.get_event_loop()
    except RuntimeError:
        asyncio.set_event_loop(asyncio.new_event_loop())
    return ShopAgent(persona, extractor=_build_extractor(), renderer=_build_renderer())


def _get_shop_agent(shop_id: str) -> ShopAgent:
    shop_agent = shop_agents.get(shop_id)
    if shop_agent is None:
        shop_agent = _build_dynamic_shop_agent(shop_id)
        if shop_agent is None:
            raise HTTPException(status_code=404, detail=f"Unknown shop: {shop_id}")
        shop_agents[shop_id] = shop_agent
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
