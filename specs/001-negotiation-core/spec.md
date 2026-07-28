# Spec 001 — Negotiation Core

## Overview & Goals

Define the negotiation state machine and per-shop persona model shared by every shop agent. This is the single source of truth for how a buyer's offer becomes an accept, a counter, or a rejection — independent of transport (local dev bridge today, Agentverse/ASI:One later) and independent of any specific shop's flavor text.

Goals:
- One deterministic, unit-testable decision function that all shop agents call.
- Persona differences (stubborn / generous / softens-near-closing / etc.) expressed entirely as data (a config schema), not as separate code paths per shop.
- A concession curve that is monotonic, bounded by the floor price, and sensitive to how many negotiation rounds remain.

## Non-goals

- Natural-language understanding (extracting a numeric offer from free text) — that is Spec 004's concern (Agent Chat Protocol / ASI:One layer). This spec assumes a numeric `buyer_offer` has already been parsed.
- Persisting negotiation history beyond a single session's lifetime (no order history, per project scope).
- Multi-item / cart negotiation — one listing per session.

## Data model / states

### States

```
OPENED --------> BUYER_OFFER --------> AGENT_EVALUATING --+--> ACCEPTED
                     ^                                     |
                     |                                     +--> COUNTERED --(loop back to BUYER_OFFER)
                     |                                     |
                     |                                     +--> REJECTED
                     +-----------------------------------------+
                                                             +--> WALKED_AWAY / EXPIRED (round budget exhausted)
```

- `OPENED` — session created for a given `(shop_id, listing_id, buyer_id)`.
- `BUYER_OFFER` — buyer has submitted a numeric offer for the current round.
- `AGENT_EVALUATING` — `engine.decide()` is invoked; always resolves synchronously to one of the terminal-per-round outcomes below.
- `COUNTERED` — agent proposes a new ask; round increments; state returns to `BUYER_OFFER` awaiting the buyer's next move.
- `ACCEPTED` — deal confirmed at `buyer_offer`.
- `REJECTED` — this specific offer is refused, but the session is not necessarily over (used for below-floor offers; UI may allow the buyer to try again within the same round budget).
- `WALKED_AWAY` / `EXPIRED` — round budget exhausted with no agreement; session is closed.

### PersonaConfig (per shop, data-driven)

| Field | Type | Meaning |
|---|---|---|
| `floor_price` | number | Absolute minimum acceptable price. Never crossed. |
| `list_price` | number | Starting ask. |
| `stubbornness` | number, 0–1 | Controls how slowly the ask concedes toward the floor across rounds (0 = concedes fast/generous, 1 = concedes slowly/stubborn). |
| `max_rounds` | int | Number of counter-offer rounds before the agent walks away. |
| `accept_tolerance` | number, 0–1 | Fractional slack: an offer within `tolerance` of the current ask is accepted outright instead of countered. |
| `closing_softening.enabled` | bool | Whether this persona softens near closing time. |
| `closing_softening.closing_hour` | int (0–23) | Local hour treated as "closing time." |
| `closing_softening.softening_start_hours_before` | number | How many hours before closing the softening effect begins ramping in. |
| `closing_softening.softening_strength` | number, 0–1 | How much extra concession (beyond the normal curve) is applied at full effect. |
| `flavor_templates` | object | In-character response text keyed by outcome (`counter`, `accept`, `reject_below_floor`, `walk_away`). Presentation only, no effect on the decision. |

### NegotiationSession (runtime state, in-memory / agent-process only — never persisted to Firebase)

| Field | Type | Meaning |
|---|---|---|
| `session_id` | string | Opaque id for this negotiation. |
| `shop_id`, `listing_id`, `buyer_id` | string | Identifies the parties. |
| `round` | int, starts at 0 | Current round number. |
| `history` | list of `{round, buyer_offer, agent_ask, outcome}` | Full trace of the session, for display and debugging. |
| `status` | one of the states above | Current session status. |

## Detailed behavior & edge cases

### Concession math

```
gap = list_price - floor_price
stubbornness_exponent(s) = 1 + 3 * s        # s∈[0,1] -> exponent∈[1,4]
concession(round) = 1 - (1 - round / max_rounds) ** stubbornness_exponent(stubbornness)
base_ask(round) = list_price - gap * concession(round)
```

`base_ask(0) == list_price`. `base_ask(max_rounds) == floor_price` exactly (concession(max_rounds) == 1). The curve is monotonically non-increasing in `round` for any `stubbornness ∈ [0,1]`.

### Closing-time softening

If `closing_softening.enabled`, compute `hours_to_close` (wrapping across midnight) from the current time to `closing_hour`. If `0 <= hours_to_close <= softening_start_hours_before`, blend the ask further toward the floor:

```
softening_factor = softening_strength * (1 - hours_to_close / softening_start_hours_before)
ask(round) = base_ask(round) - (base_ask(round) - floor_price) * softening_factor
```

Outside the softening window, `ask(round) == base_ask(round)`.

### Decision rule (per round, given `buyer_offer` and current `round`)

1. `buyer_offer < floor_price` → `REJECTED` (agent never sells below floor). Round does not increment; buyer may re-offer within the same round budget, per UI.
2. `buyer_offer >= ask(round) * (1 - accept_tolerance)` → `ACCEPTED` at `buyer_offer`.
3. Otherwise → `COUNTERED`, new ask is `ask(round + 1)`, `round += 1`.
4. If step 3 would push `round > max_rounds` → `WALKED_AWAY` instead of `COUNTERED`. Final flavor line depends on persona (`flavor_templates.walk_away`).

### Edge cases

- `buyer_offer >= list_price` on round 0 → immediate `ACCEPTED` (falls out naturally from rule 2, since `ask(0) == list_price`).
- `buyer_offer == floor_price` exactly → accepted, not rejected (rule 1 is a strict `<`).
- `max_rounds == 0` → any offer below `list_price * (1 - accept_tolerance)` walks away immediately; used for a "take it or leave it" persona if ever needed, though not part of the initial 4 shops.
- Negative or non-numeric `buyer_offer` is a validation error at the transport boundary (Spec 003/004), not something `engine.decide()` handles — it must never receive a malformed offer.

## Acceptance criteria (test scenarios)

For each of the 4 shop personas (see Spec 002 for concrete values):

1. An offer below `floor_price` is always `REJECTED`, at every round.
2. An offer at or above `list_price` on round 0 is always `ACCEPTED`.
3. `ask(round)` is non-increasing as `round` increases, for a fixed persona.
4. `ask(max_rounds)` equals `floor_price` (within floating-point tolerance).
5. A "stubborn" persona (`stubbornness` near 1) concedes less per round than a "generous" persona (`stubbornness` near 0), for the same `round` and price range.
6. A "softens-near-closing" persona's `ask(round)` at a fixed round is lower when evaluated inside its softening window than outside it.
7. Feeding a monotonically increasing sequence of buyer offers across successive rounds eventually reaches `ACCEPTED` before `max_rounds` is exhausted, for a reasonable offer trajectory.
8. Feeding a sequence of buyer offers that never approaches the ask reaches `WALKED_AWAY` exactly at `max_rounds`, never earlier or later.

## Open questions

- None blocking — `accept_tolerance` and `stubbornness_exponent` mapping constants are tunable per persona-authoring pass in Spec 002 without changing this spec's contract.
