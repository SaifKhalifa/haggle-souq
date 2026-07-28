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
progress = round / max_rounds
concession(round) = progress ** stubbornness_exponent(stubbornness)
base_ask(round) = list_price - gap * concession(round)
```

`base_ask(0) == list_price`. `base_ask(max_rounds) == floor_price` exactly (concession(max_rounds) == 1, regardless of exponent, since `progress == 1`). The curve is monotonically non-increasing in `round` for any `stubbornness ∈ [0,1]`. A higher exponent (more stubborn) keeps `concession` small until `progress` nears 1, so the ask holds firm for most of the round budget and only drops sharply at the end; a lower exponent (more generous) concedes quickly from round 1.

### Closing-time softening

If `closing_softening.enabled`, compute `hours_to_close` (wrapping across midnight) from the current time to `closing_hour`. If `0 <= hours_to_close <= softening_start_hours_before`, blend the ask further toward the floor:

```
softening_factor = softening_strength * (1 - hours_to_close / softening_start_hours_before)
ask(round) = base_ask(round) - (base_ask(round) - floor_price) * softening_factor
```

Outside the softening window, `ask(round) == base_ask(round)`.

### Decision rule (per round, given `buyer_offer` and current `round`)

An offer is **sufficient** if `buyer_offer >= floor_price` AND `buyer_offer >= ask(round) * (1 - accept_tolerance)`. The floor check is always evaluated first and is absolute — no tolerance ever allows a sale below `floor_price`, even once `ask(round)` has converged to it (see edge case below).

1. Sufficient → `ACCEPTED` at `buyer_offer`.
2. Not sufficient → this turn consumes round budget regardless of *why* it was insufficient (below floor, or just short of the ask): `next_round = round + 1`.
   - If `next_round > max_rounds` → `WALKED_AWAY`. Final flavor line depends on persona (`flavor_templates.walk_away`).
   - Else if `buyer_offer < floor_price` → `REJECTED`, new ask is `ask(next_round)`, `round = next_round`. Session is not over; buyer may re-offer against the new ask.
   - Else → `COUNTERED`, new ask is `ask(next_round)`, `round = next_round`.

This design was corrected during implementation: an earlier draft left `round` unchanged on a below-floor offer, which — combined with `ask(max_rounds) == floor_price` exactly — made `WALKED_AWAY` mathematically unreachable (any offer that ever cleared the floor would always eventually be accepted once the ask fully conceded). Charging round budget uniformly to every non-accepted turn fixes this: `WALKED_AWAY` is now reached exactly when a buyer never once offers at least `floor_price` within the round budget. A buyer who stays above the floor but far from the ask is never walked away — they are eventually accepted once `ask` fully concedes to `floor_price`, which is the intended, realistic behavior (the agent doesn't give up on someone willing to meet its minimum).

### Edge cases

- `buyer_offer >= list_price` on round 0 → immediate `ACCEPTED` (falls out naturally, since `ask(0) == list_price`).
- `buyer_offer == floor_price` exactly → accepted, not rejected (the floor check is a strict `<`).
- Once `ask(round)` has converged to `floor_price` (at `round == max_rounds`), any offer `>= floor_price` is always sufficient, since `ask * (1 - accept_tolerance) <= floor_price <= buyer_offer` — this is intentional, not a gap: full concession means the agent takes any offer at or above its minimum.
- `max_rounds == 0` → any offer below `floor_price` walks away immediately (a "take it or leave it" persona, not part of the initial 4 shops but supported by the model).
- Negative or non-numeric `buyer_offer` is a validation error at the transport boundary (Spec 003/004), not something `engine.decide()` handles — it must never receive a malformed offer.

## Acceptance criteria (test scenarios)

For each of the 4 shop personas (see Spec 002 for concrete values):

1. An offer below `floor_price`, repeated every round, is always `REJECTED` until the round budget is exhausted, then becomes `WALKED_AWAY` — never `ACCEPTED`.
2. An offer at or above `list_price` on round 0 is always `ACCEPTED`.
3. `ask(round)` is non-increasing as `round` increases, for a fixed persona.
4. `ask(max_rounds)` equals `floor_price` (within floating-point tolerance).
5. A "stubborn" persona (`stubbornness` near 1) concedes less per round than a "generous" persona (`stubbornness` near 0), for the same `round` and price range.
6. A "softens-near-closing" persona's `ask(round)` at a fixed round is lower when evaluated inside its softening window than outside it.
7. Feeding a monotonically increasing sequence of buyer offers across successive rounds eventually reaches `ACCEPTED` before `max_rounds` is exhausted, for a reasonable offer trajectory.
8. Feeding a sequence of buyer offers that stay below `floor_price` for every round reaches `WALKED_AWAY` exactly when the round budget is exhausted (the `(max_rounds + 1)`-th such offer), never earlier or later.

## Open questions

- None blocking — `accept_tolerance` and `stubbornness_exponent` mapping constants are tunable per persona-authoring pass in Spec 002 without changing this spec's contract.
