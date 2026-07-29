# Spec 004 — Agent Chat Protocol & Agentverse Integration

## Overview & Goals

Define the boundary between the transport-agnostic negotiation core (Spec 001) and the Fetch.ai stack: uAgents message handling, Agentverse hosting, and ASI:One's Agent Chat Protocol for turning free-text buyer messages into structured offers and in-character responses.

Goals:
- Every shop agent is a real, independently addressable uAgent — not a mock — runnable and fully testable without any live Agentverse/ASI:One account.
- The seam where Agent Chat Protocol plugs in is narrow and isolated, so wiring real Agentverse/ASI:One access later (once the user has created those accounts) requires no change to negotiation logic.

## Non-goals

- Implementing the actual ASI:One NLU call in this pass (no API key exists yet) — this spec defines the adapter contract; `docs/agentverse-setup.md` covers the manual account/deployment steps the user completes later.
- Multi-agent-to-agent negotiation (buyer is always a human via the frontend, not another agent).

> **Update**: The offer-extraction non-goal above has since been implemented (`agents/asi1_offer_extractor.py`) and extended further than this spec originally scoped: `agents/asi1_response_renderer.py` now generates the shop's *reply* via ASI:One too — natural, in-character, and in whichever language the buyer wrote in (Arabic, English, or a mix) — fully replacing `flavor_templates` string-formatting on the Agentverse-deployed path (see `ResponseRenderer` in `agents/response_rendering.py`). `agents/local_bridge.py` (dev-only, never deployed) keeps the deterministic `TemplateResponseRenderer` as its default so local development and this repo's test suite stay network-free, mirroring how `RegexOfferExtractor` already worked.

## Data model / interfaces

### Transport-agnostic message contract (implemented in `agents/shop_agent.py`)

```python
class IncomingMessage(BaseModel):
    text: str            # raw buyer text, e.g. "I'll give you 220"
    sender_id: str        # buyer_id
    session_id: str

class OutgoingMessage(BaseModel):
    outcome: Literal["COUNTERED", "ACCEPTED", "REJECTED", "WALKED_AWAY"]
    agent_message: str    # in-character reply text (from flavor_templates)
    current_ask: float | None
    round: int
```

`shop_agent.py`'s handler always: (1) resolves `IncomingMessage.text` to a numeric `buyer_offer` via whatever adapter is active, (2) calls `negotiation_core.engine.decide(session, buyer_offer)` (Spec 001), (3) renders the result through `flavor_templates` into `OutgoingMessage`. Steps 2–3 never change based on transport.

### Offer-extraction adapter (the part that changes over time)

```python
class OfferExtractor(Protocol):
    def extract(self, text: str) -> float | None: ...
```

- **Dev/local implementation (`RegexOfferExtractor`)**: pulls the first plausible numeric value out of `text` (handles "$220", "220", "I'll give you 220 bucks"). Good enough for local testing and the local bridge transport (Spec 003), not meant to handle full natural language.
- **Production implementation (`Asi1OfferExtractor`, code-complete but not live-wired until the user has an ASI:One key)**: sends `text` to ASI:One with a constrained prompt ("extract the buyer's numeric offer from this message, respond with just the number or null") and parses the response. Swapping this in is a one-line change in `shop_agent.py`'s construction, driven by an env var (`OFFER_EXTRACTOR=regex|asi1`), mirroring the frontend's `VITE_NEGOTIATION_MODE` split in Spec 003.

### Agentverse hosting contract

- Each shop agent is registered on Agentverse under its own agent address, running `shop_agent.py` with that shop's `personas/{personaId}.json` loaded.
- The Agent Chat Protocol envelope (Agentverse's standard chat message format) wraps `IncomingMessage`/`OutgoingMessage` at the network boundary — the adapter that unwraps/wraps this envelope is the only Agentverse-specific code in the agent, isolated to a single module (`agents/chat_protocol_adapter.py`).

## Detailed behavior & edge cases

- `OfferExtractor.extract()` returning `None` (no discernible number in the message) must not crash the handler — the agent responds asking the buyer to name a specific price, without advancing `round` or touching `negotiation_core`.
- Agentverse deployment is per-agent; one shop's agent being down does not affect another shop's availability (each is an independent uAgent process).
- The `AgentverseTransport` on the frontend (Spec 003) calls Agentverse directly from the browser — there is no server-side proxy in this project (Firebase Spark plan has no Cloud Functions), so CORS and endpoint auth must be handled at the Agentverse/ASI:One layer per `docs/agentverse-setup.md`, not by code in this repo.

## Acceptance criteria (test scenarios)

1. `RegexOfferExtractor` correctly extracts the numeric offer from a representative set of buyer message formats ("220", "$220", "I'll do 220", "how about two twenty" — last one may legitimately return `None` under the regex extractor, which is acceptable and exactly the gap ASI:One closes later).
2. A `shop_agent.py` instance, run locally via `bureau_runner.py`, responds correctly (accept/counter/reject/walk-away) to a scripted sequence of `IncomingMessage`s across all 4 personas — this is the primary pre-Agentverse verification path.
3. Swapping `OFFER_EXTRACTOR` from `regex` to `asi1` (once implemented and keyed) requires no change to `negotiation_core` or the decision flow — verified by code review/structure, not a live test, until the user has ASI:One access.
4. `docs/agentverse-setup.md` is sufficient on its own for the user to go from "no accounts" to "4 shop agents live on Agentverse, reachable via ASI:One" without needing to read this spec or the codebase.

## Open questions

- Exact ASI:One prompt wording and response parsing for `Asi1OfferExtractor` will be finalized once the user has a live key to test against — the interface (`OfferExtractor.extract`) is stable regardless of that wording.
