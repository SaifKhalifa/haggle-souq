---

description: "Task list for Material UI Theme Toggle & Storefront Creation"
---

# Tasks: Material UI Theme Toggle & Storefront Creation

**Input**: Design documents from `specs/005-mui-storefront-creation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md (all present)

**Tests**: Not explicitly requested for the frontend (no test runner exists in this codebase today — see plan.md Technical Context). Backend (`agents/`) already has pytest coverage conventions, so new backend logic gets tests; frontend verification is manual via quickstart.md.

**Organization**: Tasks are grouped by user story (US1, US2, US3 from spec.md) to enable independent implementation and testing of each.

## Path Conventions

Existing repo layout: `frontend/src/` (Vite React SPA), `agents/` (Python negotiation backend), spec docs under `specs/005-mui-storefront-creation/`. See `plan.md` → Project Structure for the full target tree.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Add `@mui/material`, `@emotion/react`, `@emotion/styled`, `@mui/icons-material` to `frontend/package.json` and install
- [ ] T002 [P] Create `frontend/src/lib/firestore.ts` exporting a `getFirestore()`-backed client, mirroring the existing pattern in `frontend/src/lib/firebase.ts`
- [ ] T003 [P] Add a `"firestore": { "rules": "firestore.rules" }` block to `firebase.json` (alongside the existing `"storage"` block)

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T004 Create `frontend/src/lib/designMode.tsx`: `DesignModeProvider` + `useDesignMode()`, backed by `localStorage["haggle-souq:design-mode"]`, defaulting to `"classic"` (research.md §2)
- [ ] T005 Relocate existing pages/components into `frontend/src/design/classic/{pages,components}/` (`Landing.tsx`, `Browse.tsx`, `ShopDetail.tsx`, `NotFound.tsx`, `NavBar.tsx`, `Footer.tsx`, `ShopCard.tsx`, `ListingCard.tsx`, `NegotiationChat.tsx`), updating their relative imports — behavior must be unchanged, this is a pure move
- [ ] T006 Create `frontend/src/design/material/theme.ts`: an MUI theme mapping the existing accent palette (`rust`/`gold`/`teal`/`plum` hex values in `frontend/src/index.css`) into MUI theme tokens, light and dark
- [ ] T007 Update `frontend/src/App.tsx` to wrap the routed tree in `DesignModeProvider` and mount `design/classic` or `design/material` based on `useDesignMode()` (material branch may render a temporary placeholder until Phase 3 completes)
- [ ] T008 [P] Extend `frontend/src/data/types.ts`: add optional `origin?: "static" | "firestore"` and `createdByUid?: string` to `Shop` (data-model.md)

**Checkpoint**: Toggle mechanism and both tree entry points exist; user story implementation can begin.

---

## Phase 3: User Story 1 - Switch between classic and Material UI designs (Priority: P1) 🎯 MVP

**Goal**: Full Material UI reimplementation of every existing page/component, functionally identical to the classic tree, switchable via a persistent toggle.

**Independent Test**: `quickstart.md` Scenario 1 — toggle on any page, confirm identical content/functionality in both designs, confirm persistence across reload, confirm no effect on in-progress negotiation state.

### Implementation for User Story 1

- [ ] T009 [US1] Add the design toggle control to `frontend/src/design/classic/components/NavBar.tsx` (calls `useDesignMode().setMode`)
- [ ] T010 [P] [US1] Create `frontend/src/design/material/components/NavBar.tsx` with the matching toggle control (MUI `AppBar`/`Toolbar`)
- [ ] T011 [P] [US1] Create `frontend/src/design/material/components/Footer.tsx` (MUI equivalent of `design/classic/components/Footer.tsx`)
- [ ] T012 [P] [US1] Create `frontend/src/design/material/components/ShopCard.tsx` (MUI `Card`)
- [ ] T013 [P] [US1] Create `frontend/src/design/material/components/ListingCard.tsx` (MUI `Card`)
- [ ] T014 [US1] Create `frontend/src/design/material/components/NegotiationChat.tsx` (MUI `Dialog`/message list — reuses the same `LocalBridgeTransport`/state logic as `design/classic/components/NegotiationChat.tsx`, ported not reinvented)
- [ ] T015 [P] [US1] Create `frontend/src/design/material/pages/Landing.tsx`
- [ ] T016 [P] [US1] Create `frontend/src/design/material/pages/Browse.tsx` (reads static `shops.json` directly for now; swapped to the merged data source in Phase 4)
- [ ] T017 [US1] Create `frontend/src/design/material/pages/ShopDetail.tsx` (depends on T012, T013, T014)
- [ ] T018 [P] [US1] Create `frontend/src/design/material/pages/NotFound.tsx`
- [ ] T019 [US1] Wire `frontend/src/App.tsx`'s material branch to the completed `design/material` page tree, replacing the Phase 2 placeholder

**Checkpoint**: User Story 1 fully functional and independently testable/demoable.

---

## Phase 4: User Story 2 - Create a new store with a chosen agent mentality (Priority: P1)

**Goal**: Any visitor can publish a new store (name, ≥1 listing, one of the 4 fixed mentalities), persisted to Firestore, negotiable using that mentality's behavior at the store's own price.

**Independent Test**: `quickstart.md` Scenario 2 — complete the creation flow end-to-end, confirm publish, confirm negotiation opens at the listing's own price and follows the chosen mentality's concession behavior.

### Implementation for User Story 2

- [ ] T020 [P] [US2] Create `firestore.rules` at the repo root per `contracts/firestore.md`
- [ ] T021 [P] [US2] Add the `/user-shops/**` block to `storage.rules` per `contracts/storage-rules.md` (existing `/shops/**` block unchanged)
- [ ] T022 [US2] Implement `frontend/src/lib/shops.ts`: `useShops()` hook merging static `shops.json` with a live `onSnapshot` subscription to the Firestore `shops` collection (research.md §4)
- [ ] T023 [US2] Implement `frontend/src/lib/createShop.ts`: validates and submits a new store (Firestore `addDoc`, optional Storage image upload to `/user-shops/{uid}/{shopId}/1.{ext}`) per `data-model.md` validation rules and FR-007's "don't discard entered data on error"
- [ ] T024 [P] [US2] Update `frontend/src/design/classic/pages/Browse.tsx` and `ShopDetail.tsx` to consume `useShops()` instead of the static `shops.json` import
- [ ] T025 [P] [US2] Update `frontend/src/design/material/pages/Browse.tsx` and `ShopDetail.tsx` to consume `useShops()`
- [ ] T026 [US2] Build `frontend/src/design/classic/pages/CreateShop.tsx`: store name, one listing (title/description/price/optional image), a persona-picker over the 4 fixed mentalities, submit disabled until all required fields are valid (FR-004, FR-006, FR-007)
- [ ] T027 [US2] Build `frontend/src/design/material/pages/CreateShop.tsx`, the MUI equivalent (depends on T023 and T026 for shared submit logic/copy)
- [ ] T028 [US2] Add a `/shops/new` route in `frontend/src/App.tsx` and an entry point ("Add your store") in both `NavBar` variants (`design/classic` and `design/material`)
- [ ] T029 [US2] Implement `agents/negotiation_core/dynamic_persona.py`: `derive_persona_for_listing(template, *, shop_id, name, list_price)` per research.md §5 and data-model.md's Derived Persona table
- [ ] T030 [US2] Update `agents/local_bridge.py`: on an unrecognized `shop_id`, fetch `{personaId, listings[0].listPrice, name}` from Firestore, load the matching template via `bureau_runner.load_personas()`, derive a `ShopAgent` via T029's helper, and cache it in `shop_agents` — per `contracts/local-bridge-http.md`
- [ ] T031 [P] [US2] Add `agents/tests/test_dynamic_persona.py`: verify the floor/list price ratio is preserved and all behavioral fields (`stubbornness`, `max_rounds`, `accept_tolerance`, `closing_softening`, `flavor_templates`) pass through unchanged

**Checkpoint**: User Story 2 fully functional and independently testable/demoable; User Story 1 unaffected.

---

## Phase 5: User Story 3 - Browse and negotiate with user-created stores like pre-seeded ones (Priority: P2)

**Goal**: Confirm the merge/negotiation work in Phase 4 produces zero visible or behavioral distinction between seeded and visitor-created stores, in either design.

**Independent Test**: `quickstart.md` Scenario 2 steps 3–5 (cross-browser visibility of a newly created store) and Scenario 3 (full regression across all 4 seeded shops).

### Implementation for User Story 3

- [ ] T032 [US3] Manual verification pass: execute `quickstart.md` Scenario 2 (steps 3–5) and Scenario 3 in full; file/fix any discrepancy found (no distinguishing label, identical negotiation behavior, zero regression on seeded shops)
- [ ] T033 [US3] Extend `agents/tests/test_local_bridge.py` with coverage for the new Firestore-fallback route, using a fake/stubbed Firestore client so the test stays hermetic

**Checkpoint**: All three user stories independently functional; seeded shops unaffected (SC-005).

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T034 [P] Update `specs/002-firebase-data-model/spec.md`'s Non-goals section to note that Firestore has been added for visitor-created stores (cross-reference `specs/005-mui-storefront-creation`), keeping spec 002 accurate for future readers
- [ ] T035 [P] Update `docs/firebase-setup.md` with a new step for `firebase deploy --only firestore`, alongside the existing storage-deploy step
- [ ] T036 Run `npm run build` and `npm run lint` in `frontend/`, and `pytest` in `agents/`; fix anything the new code surfaces
- [ ] T037 Run the full `quickstart.md` validation guide end-to-end as a final regression pass

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS both User Story 1 and User Story 2
- **User Story 1 (Phase 3)**: Depends on Foundational only — independent of User Story 2
- **User Story 2 (Phase 4)**: Depends on Foundational only for its frontend parts (T020–T028 do not require Phase 3 to be complete, though T024/T025 touch files T016/T017 also touch — sequence those two phases' Browse/ShopDetail edits if run in parallel); the backend parts (T029–T031) have no frontend dependency at all
- **User Story 3 (Phase 5)**: Depends on both User Story 1 and User Story 2 being complete (it validates their combination)
- **Polish (Phase 6)**: Depends on all prior phases

### Parallel Opportunities

- T001–T003 (Setup) in parallel
- T004, T006, T008 in parallel within Foundational (T005 and T007 touch shared files/sequencing, run after)
- Once Foundational completes: **User Story 1 and User Story 2 can be staffed and built in parallel by two independent workers** — their file sets only collide at `Browse.tsx`/`ShopDetail.tsx` (T016/T017 vs. T024/T025), so coordinate those four tasks specifically (recommended: finish T016/T017 before starting T024/T025)
- Within User Story 1: T010–T013, T015, T016, T018 are all parallel (different files)
- Within User Story 2: T020, T021 parallel; T024, T025 parallel; T029 has no dependency on any frontend task and can run fully in parallel with all of Phase 3 and the rest of Phase 4

---

## Parallel Example: User Story 1

```text
Task: "Create frontend/src/design/material/components/NavBar.tsx with the matching toggle control"
Task: "Create frontend/src/design/material/components/Footer.tsx"
Task: "Create frontend/src/design/material/components/ShopCard.tsx"
Task: "Create frontend/src/design/material/components/ListingCard.tsx"
Task: "Create frontend/src/design/material/pages/Landing.tsx"
Task: "Create frontend/src/design/material/pages/NotFound.tsx"
```

## Parallel Example: User Story 2

```text
Task: "Create firestore.rules at the repo root"
Task: "Add the /user-shops/** block to storage.rules"
Task: "Implement agents/negotiation_core/dynamic_persona.py"
```

---

## Implementation Strategy

### MVP First

1. Complete Phase 1 (Setup) + Phase 2 (Foundational)
2. Complete Phase 3 (User Story 1) → **STOP, validate via quickstart Scenario 1** → this alone is demoable (a fully working Material UI toggle on the existing catalog)
3. Complete Phase 4 (User Story 2) → **STOP, validate via quickstart Scenario 2**
4. Complete Phase 5 (User Story 3) → validates the two stories combine cleanly
5. Complete Phase 6 (Polish)

### Parallel Team Strategy

With two workers: both complete Setup + Foundational together, then Worker A takes User Story 1 (Phase 3) while Worker B takes User Story 2's frontend + backend tracks (Phase 4) in parallel — coordinating only on the `Browse.tsx`/`ShopDetail.tsx` files each touches (see Parallel Opportunities above). User Story 3 (Phase 5) starts once both land.

---

## Notes

- No `[Story]` label on Setup/Foundational/Polish tasks, per spec-kit convention.
- Every implementation task names its exact file path so it's independently actionable.
- The frontend has no automated test suite today (see plan.md); User Story verification is manual via `quickstart.md`. Backend changes (Phase 4/5) do get pytest coverage, consistent with the existing `agents/tests/` convention.
