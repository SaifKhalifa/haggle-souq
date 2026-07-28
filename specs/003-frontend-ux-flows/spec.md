# Spec 003 — Frontend UX Flows

## Overview & Goals

Define the pages, navigation, and negotiation-chat interaction model for the Haggle Souq frontend, and the abstraction that lets the chat UI talk to negotiation logic identically whether it's running locally (no Agentverse account yet) or against live Agentverse/ASI:One agents later.

Goals:
- A visitor understands the concept ("you can haggle with this shop") within seconds of landing.
- Negotiating feels like a real chat, not a form — but the underlying protocol is a constrained offer/counter exchange.
- The frontend never needs to change when the negotiation transport moves from local-dev to Agentverse.

## Non-goals

- Accounts, profiles, checkout, payments, order history.
- Real-time multi-buyer concurrency on a single listing (each session is independent; no "someone else is negotiating this item" contention handling).
- Rich media in chat (images, attachments) — text and structured offer/ask display only.

## Flows / pages

### `/` — Landing

- Hero: what Haggle Souq is, one line, plus a 3-step "how it works" (browse → offer → deal or walk away).
- Visual identity: souq/market-inspired (warm palette, distinctive type pairing), not a generic SaaS landing page.
- Primary CTA scrolls/navigates to `/shops`.

### `/shops` — Browse

- Grid of 3–4 shop cards, each visually distinct (per-shop accent color/pattern driven by persona), showing shop name, tagline, and a teaser listing/price.
- Clicking a shop navigates to `/shops/:shopId`.

### `/shops/:shopId` — Shop detail

- Shop header (name, tagline, persona flavor).
- Listing cards for that shop (image, title, list price).
- Clicking "Make an offer" on a listing opens the negotiation chat (drawer or modal) scoped to that `(shopId, listingId)`.

### Negotiation chat (drawer/modal, launched from a listing)

- Message thread: buyer messages (free text, e.g. "I'll give you 220") and agent responses (in-character, always paired with a structured current-ask display).
- Persistent state banner: `negotiating` (round N of max), `deal confirmed` (final price), or `walked away` (agent's reason, in persona voice).
- The buyer's floor-price-relevant math (agent's floor) is **never** shown to the buyer — only the current ask/counter and the buyer's own offers.
- On `ACCEPTED`, the chat shows a clear confirmation state (final price, congratulatory persona-flavored line) — this is the "deal" terminal state; no payment/checkout follows (out of scope).
- On `WALKED_AWAY`, the chat shows a clear closed state with a persona-flavored decline line, and offers a way back to browse other shops.
- Session state (`session_id`, `round`, `history`) lives in frontend memory + `localStorage` only, keyed by `(shopId, listingId)`, so a page refresh mid-negotiation can resume the same session — never sent to or stored in Firebase (Spec 002).

## Negotiation transport abstraction

```ts
interface NegotiationTransport {
  startSession(shopId: string, listingId: string): Promise<{ sessionId: string; openingAsk: number; greeting: string }>;
  sendOffer(sessionId: string, message: string): Promise<AgentResponse>;
}

interface AgentResponse {
  outcome: "COUNTERED" | "ACCEPTED" | "REJECTED" | "WALKED_AWAY";
  agentMessage: string;      // in-character reply text
  currentAsk?: number;       // present unless outcome is a terminal walk-away
  round: number;
}
```

Two implementations, selected at build/runtime via `VITE_NEGOTIATION_MODE`:

- **`local`** (default for dev, and for the demo until Agentverse is set up): `LocalBridgeTransport` calls a small local-only bridge server that imports the same `negotiation_core` engine and persona JSON the Python agents use, so behavior is identical to the real agents even before they're deployed.
- **`agentverse`**: `AgentverseTransport` calls the deployed Agentverse/ASI:One endpoint directly from the browser (see Spec 004, `docs/agentverse-setup.md`). No app code besides this implementation and the env var changes when cutting over.

The chat UI component only ever depends on the `NegotiationTransport` interface — never on which implementation is active.

## Detailed behavior & edge cases

- If `startSession` or `sendOffer` fails (network error, bridge/agent unreachable), the chat shows a clear "the shop is unavailable right now" state rather than hanging — never a silent failure or infinite spinner.
- A buyer sending non-numeric or unparseable text (e.g. "maybe 200ish?") is handled by the transport's message layer (local bridge does simple number extraction for dev; Agentverse/ASI:One handles this via the NLU layer in production) — the frontend just renders whatever `AgentResponse` comes back.
- Mobile-first layout: the negotiation chat must be fully usable on a small viewport (drawer becomes full-screen on mobile).
- No dead ends: every terminal state (`ACCEPTED`, `WALKED_AWAY`) offers a clear next action (browse more shops, or try another listing from the same shop).

## Acceptance criteria (test scenarios)

1. Landing → Browse → Shop detail → open negotiation chat is reachable in 3 clicks or fewer.
2. Starting a negotiation shows the shop's opening ask before the buyer sends any message.
3. Submitting an offer above the shop's current ask results in an `ACCEPTED` response and a visible deal-confirmed state.
4. Submitting a very low offer across enough rounds results in a `WALKED_AWAY` response and a visible closed state, with no further offers accepted in that session.
5. Refreshing the page mid-negotiation resumes the same session (round count and history preserved) rather than restarting it.
6. The floor price is never present in any client-visible payload or UI element at any point.
7. The entire flow (landing → deal or walk-away) is usable on a 375px-wide viewport without horizontal scrolling or clipped controls.

## Open questions

- None blocking for MVP. Whether to add a "counter-offer suggestion" affordance (quick-reply buttons alongside free text) is a nice-to-have, not required for Definition of Done.
