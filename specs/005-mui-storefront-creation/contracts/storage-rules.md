# Contract: Storage rules addition for visitor-uploaded listing images

Appended to the existing `storage.rules` (the current `/shops/**` block is unchanged — see research.md §6 for why this is a separate tree rather than a loosened existing rule):

```
match /user-shops/{uid}/{allPaths=**} {
  allow read: if true;
  allow write: if request.auth != null && request.auth.uid == uid;
}
```

## Path convention

```
/user-shops/{uid}/{shopId}/{n}.{ext}
```

- `uid`: the anonymous Firebase Auth uid of the store's creator (must match the authenticated caller — enforced by the rule above).
- `shopId`: the Firestore document ID of the store, generated client-side before upload (via `doc(collection(db, "shops")).id`) so the image path is known before the Firestore write happens.
- `n`: `1` for MVP (one image per listing at creation time).

The resulting download URL is written into the listing's `imagePath` field in the same Firestore document creation call.
