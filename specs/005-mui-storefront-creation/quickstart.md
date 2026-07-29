# Quickstart: Validating Material UI Toggle & Storefront Creation

## Prerequisites

- `docs/firebase-setup.md` steps 1–5 complete (Firestore additionally needs `firebase deploy --only firestore` after this feature adds `firestore.rules` — see `contracts/firestore.md`).
- `cd frontend && npm install` (pulls in the new MUI + any new Firestore imports).
- Local negotiation bridge running: `cd agents && uvicorn local_bridge:app --reload --port 8000`.
- Frontend dev server: `cd frontend && npm run dev`.

## Scenario 1 — Design toggle (User Story 1)

1. Load `http://localhost:5173/`. Confirm the classic (Tailwind) design renders by default.
2. Click the design toggle in the nav bar. Confirm the same page re-renders in Material UI with identical content.
3. Navigate to `/shops` and a shop detail page; confirm both stay in the chosen design.
4. Reload the browser tab. Confirm the Material UI choice persisted (no flash of classic design before it applies).
5. Open a negotiation chat, toggle design mid-conversation, confirm the conversation thread and state are untouched.

**Expected**: All pages render correctly in both designs; toggle state survives reload; negotiation state is unaffected by the toggle.

## Scenario 2 — Create a store (User Story 2 & 3)

1. From `/shops`, open the store-creation flow.
2. Submit the form with a store name, one listing (title/description/price, no image), and mentality "The Generous Trader".
3. Confirm the store appears in `/shops` within a few seconds, without a full page reload (real-time `onSnapshot` update).
4. Open a second browser (or an incognito window, to get a fresh anonymous uid) and load `/shops`. Confirm the new store appears there too, indistinguishable from seeded stores.
5. Open the new store's listing and negotiate: offer a price between the listing's price and a low-ball number. Confirm the agent's opening ask equals the listing's price (not the persona template's `list_price`), and that concession pace/generosity matches "The Generous Trader" (quick, friendly concessions) rather than a different mentality.
6. Repeat store creation, this time omitting the required mentality selection — confirm the form blocks submission.
7. Repeat store creation with the local bridge stopped (simulating a write failure) — confirm an error is shown and the form's entered values are still present.

**Expected**: New store negotiates using the chosen mentality's behavior at the store's own price; validation blocks incomplete submissions without data loss; seeded stores (`/shops/the-fair-broker` etc.) still negotiate exactly as before (SC-005 regression check).

## Scenario 3 — Regression check for pre-seeded shops

1. Visit each of the 4 seeded shops in both classic and Material UI designs.
2. Complete a full negotiation to "accepted" on at least one seeded shop.

**Expected**: No behavior change from the pre-feature baseline.
