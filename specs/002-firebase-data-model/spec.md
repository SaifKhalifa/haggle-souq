# Spec 002 — Firebase Data Model & Security Rules

## Overview & Goals

Define exactly what Firebase is responsible for in this project — Authentication, Cloud Storage, and Hosting only, per project constraint — and the security rules that keep it safe with zero server-side code (Spark/free plan, no Cloud Functions).

Goals:
- A buyer can use the app anonymously with no signup friction.
- Shop/listing imagery is served reliably and cheaply from Storage.
- No product data lives in a live database; shops/listings/personas are static data shipped with the app and the agents, so there is exactly one source of truth for both.

## Non-goals

- No Realtime Database.
- No persistent negotiation/order history (explicitly out of scope for the MVP).
- No real seller *authentication* beyond anonymous auth, and no editing/deleting another visitor's store.

> **Update (spec 005)**: The "no Firestore" and "no seller-uploaded imagery" non-goals above have been deliberately reopened by [`specs/005-mui-storefront-creation`](../005-mui-storefront-creation/spec.md), which adds a `shops` Firestore collection and a `/user-shops/**` Storage path so any visitor can publish a new store. Pre-seeded shops (this spec's original scope) are unaffected and still work exactly as described below — the static-JSON model here remains their source of truth. See spec 005's `research.md` for why a live database became necessary and how it coexists with this spec's original constraints.

## Data model

### Authentication

- **Provider:** Anonymous Auth only.
- On first visit, the frontend calls `signInAnonymously()`. The resulting Firebase `uid` is used as the stable `buyer_id` for the browser session (persists across reloads via Firebase's own session persistence; a new `uid` after clearing storage is acceptable — no continuity guarantee is promised or needed).
- No email/password, no OAuth providers, no user profile document anywhere.

### Cloud Storage layout

```
/shops/{shopId}/avatar.{ext}
/shops/{shopId}/listings/{listingId}/{n}.{ext}
```

- `shopId` and `listingId` correspond exactly to the ids used in the static shop/listing JSON shipped with the frontend (Spec 003) and the persona JSON shipped with the agents (Spec 001/002-agents).
- Images are seeded via the Firebase Console or `gsutil`/Storage CLI by the project owner during setup — never uploaded by end users.

### Static shop/listing data (not Firebase — checked into the repo)

Lives at `frontend/src/data/shops.json` (or equivalent), shape:

```json
{
  "shops": [
    {
      "id": "the-stubborn-merchant",
      "name": "...",
      "tagline": "...",
      "personaId": "the-stubborn-merchant",
      "listings": [
        { "id": "laptop-01", "title": "...", "listPrice": 350, "imagePath": "shops/the-stubborn-merchant/listings/laptop-01/1.jpg" }
      ]
    }
  ]
}
```

`personaId` links a shop to its `agents/personas/{personaId}.json` file (Spec 001), keeping presentation data (frontend) and negotiation data (agents) separate but joined by id — a shop's displayed `listPrice` must equal that persona's `list_price` for the corresponding listing so the UI never shows a number the agent contradicts.

### Firebase Hosting

- Single-page app build output (`frontend/dist`) deployed as the Hosting public directory.
- Rewrite rule: all paths not matching a static asset rewrite to `/index.html`, so client-side routing (landing / shop browse / shop detail) works on direct navigation and refresh.

## Security rules

### Storage rules

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /shops/{allPaths=**} {
      allow read: if true;
      allow write: if false;
    }
  }
}
```

Public read (marketplace images must be visible to anonymous visitors), write fully closed — images are seeded out-of-band, never through the app.

### Auth

No custom claims, no rules beyond "must be signed in (anonymously) to read Storage" — actually not even that is required since Storage read is public; anonymous auth exists purely to give the frontend a stable `buyer_id`, not to gate access to anything.

## Detailed behavior & edge cases

- If anonymous sign-in fails (offline, blocked by browser privacy settings), the frontend must still let the visitor browse shops and listings — only starting a negotiation session requires a `buyer_id`. Fall back to a client-generated UUID stored in memory for that session if Firebase Auth is unavailable, so a demo never hard-fails on this dependency.
- Storage reads use standard Firebase Storage download URLs; the frontend should treat a missing/broken image gracefully (placeholder), never block page render on image load.

## Acceptance criteria (test scenarios)

1. A fresh anonymous visitor can load `/shops` and see all shops/listings without any explicit login action.
2. Shop and listing images load from Storage without authentication errors.
3. Attempting a client-side write to `/shops/**` in Storage (e.g. via the console/emulator) is denied by rules.
4. Deep-linking directly to `/shops/:shopId` (bypassing the landing page) renders correctly after a Hosting deploy (rewrite rule works).
5. Every `listPrice` in the static shop JSON matches the `list_price` of its linked persona JSON exactly (a data-integrity check run in CI/tests, not a Firebase rule).

## Open questions

- None blocking. If a future post-MVP iteration needs seller-uploaded imagery or persistent order history, that reopens this spec to add Firestore and authenticated write rules — explicitly deferred, not designed for now.
