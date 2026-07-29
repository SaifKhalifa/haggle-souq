# Data Model: Material UI Theme Toggle & Storefront Creation

## Shop (extends existing `frontend/src/data/types.ts` `Shop`)

| Field | Type | Source | Notes |
|---|---|---|---|
| `id` | string | static slug \| Firestore doc ID | Unified across both origins |
| `name` | string | both | |
| `tagline` | string | both | |
| `personaId` | one of 4 fixed persona ids | both | Never a custom value (FR-006) |
| `accent` | `"rust" \| "gold" \| "teal" \| "plum"` | both | Assigned deterministically for visitor-created stores (hash of `id` into the 4 accents) — creator does not choose it |
| `personalityBlurb` | string | both | For visitor-created stores, defaulted from the chosen persona's flavor if the creator leaves it blank |
| `listings` | `Listing[]`, min length 1 | both | Enforced at publish time (FR-004, edge case) |
| `origin` | `"static" \| "firestore"` | derived, not persisted in Firestore | Internal only — never surfaced in UI (FR-008); used only to route negotiation session calls to the right backend code path (§5 of research.md) |
| `createdByUid` | string \| undefined | Firestore only | Present only for visitor-created stores; used solely to satisfy FR-011 (no edit/delete UI exists yet, so this is forward-looking, not enforced by any UI today) |

## Listing (extends existing `Listing` type)

| Field | Type | Notes |
|---|---|---|
| `id` | string | Static slug or `crypto.randomUUID()` for visitor-created |
| `title` | string | Required |
| `description` | string | Required |
| `listPrice` | number | Required, > 0 |
| `imagePath` | string \| null | Optional; `null`/absent renders the existing placeholder pattern |

## Agent Mentality (read-only reference data, not user-editable)

Backed by the existing `agents/personas/*.json` files — no new schema. The creation UI presents exactly these 4, keyed by `id`:

| id | Display name |
|---|---|
| `the-stubborn-merchant` | The Stubborn Merchant |
| `the-generous-trader` | The Generous Trader |
| `the-closing-time-softy` | The Closing-Time Softy |
| `the-fair-broker` | The Fair Broker |

## Design Preference (client-only, not persisted server-side)

| Field | Type | Storage |
|---|---|---|
| `mode` | `"classic" \| "material"` | `localStorage["haggle-souq:design-mode"]` |

## Derived Persona (runtime-only, backend; never persisted)

Constructed per negotiation session for a visitor-created store's listing — see research.md §5. Not a stored entity; documented here only because it's the shape that crosses the frontend/backend boundary conceptually (frontend never sees it directly, only its effects: opening ask, counters, acceptance).

| Field | Derivation |
|---|---|
| `id` | shop's `id` |
| `name` | shop's `name` |
| `list_price` | listing's `listPrice` |
| `floor_price` | `listing.listPrice * (template.floor_price / template.list_price)` |
| `stubbornness`, `max_rounds`, `accept_tolerance`, `closing_softening`, `flavor_templates` | copied verbatim from the selected mentality's template `PersonaConfig` |

## Validation Rules

- A store cannot be published without: non-empty `name`, at least one `listing` with non-empty `title`/`description` and `listPrice > 0`, and a selected `personaId` from the fixed set of 4 (FR-004, FR-006, FR-007).
- `listPrice` must be a positive number; the UI must reject non-numeric or ≤ 0 input before submission (client-side), and Firestore security rules re-validate the same shape server-side (defense in depth, since Storage/Firestore writes are otherwise open to any anonymous uid).
- No uniqueness constraint on `name` across stores (edge case: duplicate names are allowed).
