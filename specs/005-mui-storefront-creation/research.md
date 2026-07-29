# Research: Material UI Theme Toggle & Storefront Creation

## 1. Theming approach: dual component trees vs. single themed tree

**Decision**: Maintain two parallel presentation trees — the existing Tailwind components (moved under `frontend/src/design/classic/`) and a new MUI tree (`frontend/src/design/material/`) — both driven by the same data/business-logic layer (hooks, transport, types). A top-level `DesignModeProvider` + `useDesignMode()` picks which tree `App.tsx` mounts.

**Rationale**: FR-003 requires both designs to be functionally identical, not just re-skinned via CSS variables. Tailwind's utility classes and MUI's `sx`/`styled` component model are different enough that a single component tree branching internally on design mode would be full of conditionals and hard to keep in sync. Two thin page/component trees sharing one data layer keeps each tree simple and keeps the "same data, same actions" guarantee structural rather than a matter of discipline.

**Alternatives considered**:
- *CSS-variable-only theme swap*: rejected — MUI ships its own component primitives (Button, Card, Dialog); you cannot "reskin" Tailwind markup into MUI's DOM/accessibility behavior with variables alone.
- *MUI everywhere, drop Tailwind*: rejected — the user explicitly asked for a toggle between old and new, not a replacement.

## 2. Design preference persistence

**Decision**: `localStorage` key `haggle-souq:design-mode` with value `"classic" | "material"`, read once at app init (default `"classic"` if absent/invalid), written on toggle. No Firestore/account involvement (matches the existing `buyerId.ts` / `NegotiationChat` local-storage patterns already in this codebase).

**Rationale**: No accounts exist; per-browser persistence is the only mechanism available and is consistent with how negotiation state already persists (`frontend/src/components/NegotiationChat.tsx:30-49`).

## 3. Store & listing persistence: Firestore schema shape

**Decision**: One Firestore collection, `shops`, doc ID = auto-generated. Each shop document embeds its listings as an array field (not a subcollection), mirroring the shape of `frontend/src/data/shops.json` almost exactly so the merge layer (§4) stays simple.

```
shops/{shopId}
  name: string
  tagline: string
  personalityBlurb: string
  personaId: "the-stubborn-merchant" | "the-generous-trader" | "the-closing-time-softy" | "the-fair-broker"
  accent: "rust" | "gold" | "teal" | "plum"
  createdByUid: string          # anonymous auth uid of the creator
  createdAt: Timestamp
  listings: [
    {
      id: string                # crypto.randomUUID(), client-generated
      title: string
      description: string
      listPrice: number
      imagePath: string | null  # Storage path, see §6
    }
  ]
```

**Rationale**: At MVP scale (a handful of listings per store, per FR-004/edge cases: "at least one listing"), an embedded array avoids a second round-trip/subcollection read for every shop card and keeps one document = one store = one atomic create, matching FR-007's "reject incomplete submissions, don't discard partial data" requirement (single write, no partial multi-doc state to clean up on failure).

**Alternatives considered**:
- *Subcollection `shops/{shopId}/listings/{listingId}`*: rejected for MVP — adds a second query per shop for no present benefit (no per-listing independent lifecycle yet: FR-011 forbids editing/deleting anyway).
- `accent` is assigned round-robin/deterministically from `shopId` hash at creation time rather than creator-chosen, keeping the creation form focused on name/listings/mentality only (spec doesn't mention letting creators pick a color).

## 4. Merging static and Firestore shops into one browsing list

**Decision**: A new `useShops()` hook (`frontend/src/lib/shops.ts`) that: (a) returns the static `shops.json` entries synchronously and immediately, (b) subscribes to the `shops` Firestore collection via `onSnapshot`, (c) concatenates static + live results into one `Shop[]`, deduped by `id` (static ids always win on collision, which cannot practically happen since Firestore auto-IDs never match the static slugs). Pages (`Browse.tsx`, `ShopDetail.tsx`) consume this hook instead of importing `shops.json` directly.

**Rationale**: FR-008 requires no distinction between seeded and visitor-created stores in browsing; a single merged list is the simplest way to guarantee that structurally. `onSnapshot` (rather than one-shot `getDocs`) satisfies SC-003's "appears in shop browsing in under 3 minutes" trivially (it appears within the snapshot latency, typically sub-second) and means a second browser tab sees new stores without a manual refresh.

## 5. Negotiation parity for visitor-created stores (backend)

**Context**: `agents/shop_agent.py` and `agents/local_bridge.py` today assume one persona file == one shop == one listing, all sharing the same id (`ShopAgent.__init__` names the uagents `Agent` after `persona.id`; `_get_or_create_session` hard-codes `shop_id=self.persona.id, listing_id=self.persona.id`). This works only because every seeded shop's single listing happens to share its id with its shop and its persona. Visitor-created stores break this: a creator picks one of 4 *mentality templates* but sets their *own* listing price, so the same mentality must now produce different floor/list prices for different stores.

**Decision**: Keep `negotiation_core` (the pure `decide`/`effective_ask` engine) unchanged — it already takes a fully-formed `PersonaConfig`, no coupling to *which* persona. Add one small helper, `derive_persona_for_listing(template: PersonaConfig, *, shop_id: str, name: str, list_price: float) -> PersonaConfig`, that copies the template's *behavioral* fields (`stubbornness`, `max_rounds`, `accept_tolerance`, `closing_softening`, `flavor_templates`) and overrides `id`, `name`, `list_price`, and a proportionally-derived `floor_price = list_price * (template.floor_price / template.list_price)` — preserving each mentality's "how big a discount will I ultimately give" ratio regardless of the store's actual price. `local_bridge.py` builds and caches a `ShopAgent` per dynamic shop the first time it's requested (fetching `{personaId, listPrice}` for that shop/listing from Firestore), alongside the existing statically-built ones — the static path (`shop_agents` dict built from `agents/personas/*.json` at startup) is untouched, satisfying SC-005 (zero regression for seeded shops).

**Rationale**: Smallest change that makes FR-009 literally true ("same rules... same chosen mentality") without touching the tested, spec-001-governed core engine, and without requiring every store to have a bespoke persona file.

**Alternatives considered**:
- *Let visitors set their own floor_price/stubbornness too*: rejected by the user's own decision (mentality selection only, no custom tuning).
- *Store a fully-materialized PersonaConfig in Firestore at creation time instead of deriving it per-request*: rejected — derivation is cheap, deterministic, and avoids a second source of truth for "what a mentality means" drifting from `agents/personas/*.json`.

## 6. Storage rules for visitor-uploaded listing images

**Decision**: Add a new path, separate from the existing project-owner-seeded tree, so `storage.rules`'s existing `/shops/**` invariant ("write: if false", seeded only by the owner) is not weakened:

```
/user-shops/{uid}/{shopId}/{n}.{ext}   // one image per listing at creation time, MVP scope: 1 listing's image
```

```
match /user-shops/{uid}/{allPaths=**} {
  allow read: if true;
  allow write: if request.auth != null && request.auth.uid == uid;
}
```

**Rationale**: Keeps the two trust boundaries (project-owner-seeded vs. visitor-uploaded) structurally separate rather than relying on a single rule to distinguish them by convention, directly answering spec 002's non-goal reversal ("images seeded manually... never uploaded by end users") — that rule still holds for `/shops/**`; the exception is scoped to the new tree only.

## 7. Material UI package choice

**Decision**: `@mui/material` (current stable major, which supports React 19) + `@emotion/react` + `@emotion/styled` (MUI's default styling engine) + `@mui/icons-material` for the small set of icons needed (toggle icon, close icon, etc.).

**Rationale**: Standard, most-documented MUI setup; no need for the `@mui/material-nextjs` or Pigment CSS variants since this is a plain Vite SPA, not Next.js.
