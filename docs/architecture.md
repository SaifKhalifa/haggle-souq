# Architecture

## System overview

```
┌─────────────────────┐        ┌──────────────────────────┐        ┌───────────────────────┐
│      Frontend        │        │   Negotiation transport   │        │   Negotiation logic     │
│  (React + Vite, on   │◄──────►│  NegotiationTransport      │◄──────►│  agents/negotiation_core │
│  Firebase Hosting)   │        │  interface (Spec 003)      │        │  (pure Python, shared)   │
└─────────────────────┘        └──────────────────────────┘        └───────────────────────┘
                                          │           │
                          ┌───────────────┘           └───────────────┐
                          ▼                                           ▼
             LocalBridgeTransport                          AgentverseTransport
             → agents/local_bridge.py                       → deployed uAgents on
               (dev-only FastAPI, direct                      Agentverse, driven by
               ShopAgent calls, no network)                    ASI:One + Agent Chat Protocol
```

Firebase provides exactly three things: Anonymous Auth (a stable buyer id), Cloud Storage (shop/listing images), and Hosting (serving the built SPA). There is no Firestore and no Cloud Functions — see [`specs/002-firebase-data-model/spec.md`](../specs/002-firebase-data-model/spec.md).

## The negotiation state machine

Every negotiation goes through the same state machine regardless of transport:

```
OPENED → BUYER_OFFER → AGENT_EVALUATING → ACCEPTED
                                        → COUNTERED (loops back to BUYER_OFFER)
                                        → REJECTED (below floor, loops back)
                                        → WALKED_AWAY (round budget exhausted)
```

An offer is accepted if it clears both the shop's absolute floor price and the current round's ask (within a small tolerance). Every non-accepted turn — whether rejected for being below floor, or merely countered — consumes round budget, so a shop eventually walks away from a buyer who never once meets its floor, while a buyer who stays above the floor is always eventually accepted once the shop's ask fully concedes down to that floor. See [`specs/001-negotiation-core/spec.md`](../specs/001-negotiation-core/spec.md) for the full concession-curve math and [`agents/negotiation_core/engine.py`](../agents/negotiation_core/engine.py) for the implementation.

Each shop's personality (stubborn / generous / softens near closing time / fair) is entirely data — a `PersonaConfig` JSON file under [`agents/personas/`](../agents/personas/) — not separate code per shop. The same `decide()` function drives all four.

## Agent architecture

```
agents/negotiation_core/   Pure Python: PersonaConfig, NegotiationSession, decide(). No
                           uagents dependency, fully unit tested.
agents/personas/*.json     One persona per shop — floor/list price, stubbornness, round
                           budget, closing-time softening, in-character flavor text.
agents/shop_agent.py       ShopAgent: wraps a uagents.Agent around negotiation_core.
                           Its handle_incoming() is a pure function — no networking —
                           making it directly callable from both the local bridge and
                           tests.
agents/offer_extraction.py RegexOfferExtractor (dev): pulls a number out of free text.
agents/asi1_offer_extractor.py
                           Asi1OfferExtractor (production): same interface, calls
                           ASI:One's NLU to extract the offer instead of regex.
agents/chat_protocol_adapter.py
                           The only Agentverse/Agent-Chat-Protocol-specific module —
                           converts protocol envelopes to/from ShopAgent's messages.
                           Additive; nothing else changes when this is wired in.
agents/bureau_runner.py    Runs all four shop agents together locally via uagents.Bureau.
agents/local_bridge.py     Dev-only FastAPI app exposing ShopAgent.handle_incoming()
                           over HTTP, so the frontend can negotiate before any
                           Agentverse account exists.
```

Swapping `RegexOfferExtractor` for `Asi1OfferExtractor`, or wiring `chat_protocol_adapter.py` onto a `ShopAgent`, requires no change to `negotiation_core` or the decision flow — that seam is the whole point of spec 004.

## Frontend architecture

Pages: landing (`/`), shop browse grid (`/shops`), shop detail (`/shops/:shopId`). Shop and listing data is static JSON (`frontend/src/data/shops.json`) — the same source of truth the agents' persona files use, joined by id, so the UI never shows a price the agent would contradict, and the floor price is never sent to the browser at all.

The negotiation chat (`NegotiationChat.tsx`, opened from a listing) talks only to the `NegotiationTransport` interface (`frontend/src/lib/negotiation/transport.ts`):

```ts
interface NegotiationTransport {
  startSession(shopId: string, listingId: string): Promise<StartSessionResult>;
  sendOffer(sessionId: string, message: string): Promise<AgentResponse>;
}
```

Two implementations exist. `LocalBridgeTransport` (used today) calls the local FastAPI bridge. `AgentverseTransport` (code-complete, not yet wired into any page — see [`docs/deployment.md`](deployment.md)) calls a deployed Agentverse endpoint directly from the browser, since Firebase Hosting is static and there's no server-side proxy. Session state (id, round, message history) persists to `localStorage` keyed by `(shopId, listingId)`, so a page refresh mid-negotiation resumes rather than restarts.

## Data flow for a single negotiation

1. Buyer opens a listing's negotiation chat → `startSession(shopId, listingId)` → transport returns the shop's opening ask (`list_price`) and a greeting.
2. Buyer types a message → `sendOffer(sessionId, text)`.
3. The active `OfferExtractor` turns `text` into a numeric offer (or `null`, prompting for a specific number).
4. `negotiation_core.decide()` evaluates the offer against the persona and the session's round, returning `ACCEPTED` / `COUNTERED` / `REJECTED` / `WALKED_AWAY` plus the next ask.
5. The outcome is rendered through the persona's in-character `flavor_templates` and returned to the chat UI, which shows the message, the current ask, and — on a terminal outcome — a deal-confirmed or walked-away banner.
