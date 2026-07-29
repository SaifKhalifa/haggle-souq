# Implementation Plan: Material UI Theme Toggle & Storefront Creation

**Branch**: `005-mui-storefront-creation` | **Date**: 2026-07-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-mui-storefront-creation/spec.md`

## Summary

Give visitors a toggle between the existing Tailwind design ("classic") and a new Material UI design, both rendering identical shop/listing/negotiation functionality from a shared data layer. Add a store-creation flow that lets any visitor publish a new store (name, ≥1 listing, one of the 4 existing negotiation mentalities) backed by a new Firestore collection, merged transparently with the existing static-JSON seeded shops everywhere shops are browsed. Extend the local negotiation bridge so a visitor-created store's listing negotiates using its chosen mentality's *behavior* at its *own* price, without touching the shared negotiation engine.

## Technical Context

**Language/Version**: TypeScript ~6.0 / React 19.2 (frontend, existing); Python 3.x (agents backend, existing, unchanged)

**Primary Dependencies**: `@mui/material` + `@emotion/react` + `@emotion/styled` + `@mui/icons-material` (new); React Router 7, Tailwind 4 (existing, unchanged, kept for the classic tree); Firebase JS SDK 12 — adding `firebase/firestore` (existing package, new module used); FastAPI/uagents/pydantic (existing backend, unchanged dependencies, one new internal module)

**Storage**: Firestore (new) for visitor-created shops/listings; Firebase Storage (existing) extended with a new `/user-shops/**` path for visitor-uploaded listing images; static `frontend/src/data/shops.json` (existing, unchanged) for seeded shops — see `research.md` §3–§6

**Testing**: `agents/tests` (pytest, existing) gains coverage for the new persona-derivation helper. The frontend has no test runner configured today (oxlint lint-only); this feature does not introduce one — `quickstart.md` is the manual verification path, consistent with the rest of this codebase.

**Target Platform**: Web SPA served via Firebase Hosting (existing); negotiation served by the local dev bridge (`agents/local_bridge.py`) today and Agentverse-deployed agents per spec 004 — both code paths are extended identically (research.md §5)

**Project Type**: Web application (existing `frontend/` SPA + `agents/` Python negotiation backend split; no new top-level project)

**Performance Goals**: Design toggle fully re-renders in <2s (SC-001); a newly created store is visible in browsing within seconds via Firestore's real-time `onSnapshot` (comfortably inside SC-003's 3-minute budget, which is dominated by the creator filling out the form, not propagation latency)

**Constraints**: Firebase Spark/free-plan only, no Cloud Functions (carried over from spec 002 — Firestore writes/derivations here are all client-side or within the existing local bridge, nothing server-side beyond Firestore/Storage rules)

**Scale/Scope**: Demo-marketplace scale (tens of shops, not enterprise volume); no pagination/search requirements introduced by this feature

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` has not been ratified for this project (template placeholders only) — there are no defined gates to evaluate. No violations to justify; `Complexity Tracking` below is empty accordingly.

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── design/
│   │   ├── classic/           # existing Tailwind pages+components, relocated here unchanged
│   │   │   ├── pages/         # Landing, Browse, ShopDetail, NotFound
│   │   │   └── components/    # NavBar, Footer, ShopCard, ListingCard, NegotiationChat
│   │   └── material/          # NEW: MUI equivalents, 1:1 mirrored structure
│   │       ├── pages/
│   │       └── components/
│   ├── lib/
│   │   ├── shops.ts           # NEW: useShops() — merges static shops.json + Firestore
│   │   ├── createShop.ts      # NEW: store-creation submit logic (Firestore + Storage writes)
│   │   ├── designMode.tsx     # NEW: DesignModeProvider / useDesignMode (localStorage-backed)
│   │   └── firestore.ts       # NEW: getFirestore() client init, alongside existing firebase.ts
│   ├── data/                  # unchanged: shops.json; types.ts gains origin/createdByUid fields
│   └── App.tsx                # updated: mounts design/classic or design/material based on mode
└── ...

agents/
├── negotiation_core/
│   └── dynamic_persona.py     # NEW: derive_persona_for_listing()
├── local_bridge.py            # updated: Firestore-backed fallback for unrecognized shop_id
└── tests/
    └── test_dynamic_persona.py  # NEW

firestore.rules                # NEW (repo root, alongside existing storage.rules)
firebase.json                  # updated: add "firestore" block
storage.rules                  # updated: add /user-shops/** block (existing /shops/** untouched)
```

**Structure Decision**: No new top-level project. The existing `frontend/` (Vite React SPA) and `agents/` (Python negotiation backend) split is unchanged. Inside `frontend/src`, this feature introduces a `design/{classic,material}` split (research.md §1) so both presentation layers stay simple and share one data layer (`lib/shops.ts`, existing types). Inside `agents/`, one new module plus a small addition to `local_bridge.py` implement the persona-derivation fallback (research.md §5) without modifying the tested `negotiation_core` engine itself.

## Complexity Tracking

No constitution violations to justify — see Constitution Check above.
