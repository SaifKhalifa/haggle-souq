# Contract: Firestore `shops` collection

## Schema

See `data-model.md` for the full field table. Summary shape:

```ts
type ShopDoc = {
  name: string;
  tagline: string;
  personalityBlurb: string;
  personaId: "the-stubborn-merchant" | "the-generous-trader" | "the-closing-time-softy" | "the-fair-broker";
  accent: "rust" | "gold" | "teal" | "plum";
  createdByUid: string;
  createdAt: Timestamp;
  listings: Array<{
    id: string;
    title: string;
    description: string;
    listPrice: number;
    imagePath: string | null;
  }>;
};
```

## Security rules (`firestore.rules`, new file)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /shops/{shopId} {
      allow read: if true;

      allow create: if request.auth != null
        && request.resource.data.createdByUid == request.auth.uid
        && request.resource.data.name is string && request.resource.data.name.size() > 0
        && request.resource.data.personaId in [
             "the-stubborn-merchant", "the-generous-trader",
             "the-closing-time-softy", "the-fair-broker"
           ]
        && request.resource.data.listings is list
        && request.resource.data.listings.size() >= 1;

      allow update, delete: if false; // FR-011: no editing/deleting, not even by the creator, for this MVP
    }
  }
}
```

`firebase.json` must add a `"firestore": { "rules": "firestore.rules" }` block (mirroring the existing `"storage"` block) so `firebase deploy --only firestore` picks it up.

## Client read/write contract (frontend)

- **Read**: `useShops()` subscribes to `collection(db, "shops")` via `onSnapshot`; no auth required (public read).
- **Write**: store creation calls `addDoc(collection(db, "shops"), payload)` exactly once per successful submission — one document, one write, no partial multi-step writes to roll back on failure (supports FR-007's "don't discard entered data on error": the form only clears its local state after the write resolves).
