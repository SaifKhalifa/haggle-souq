# Firebase Setup

Haggle Souq uses Firebase for **Anonymous Authentication**, **Cloud Storage** (shop/listing imagery), **Hosting** (serving the built frontend), and — since [`specs/005-mui-storefront-creation`](../specs/005-mui-storefront-creation/spec.md) added visitor-created stores — **Firestore** (the `shops` collection for those stores only; pre-seeded shops are still static JSON). There is no Realtime Database and no Cloud Functions — see [`specs/002-firebase-data-model/spec.md`](../specs/002-firebase-data-model/spec.md) for the original constraints and its "Update (spec 005)" note for what changed.

The project (`haggle-souq`) and its config files (`.firebaserc`, `firebase.json`, `storage.rules`) already exist in this repo, and a web app is already registered (step 2). Two steps below still require a one-time click in the Firebase Console, since they can't be provisioned headlessly for a brand-new project — everything else is a CLI command.

## 1. Prerequisites

```bash
npm install -g firebase-tools   # if you don't already have it
firebase login
firebase use haggle-souq        # picks up .firebaserc's default project
```

## 2. Register the web app and configure the frontend

Unlike Storage, a Firebase web app registration *can* be scripted:

```bash
firebase apps:create WEB "Haggle Souq Web" --project haggle-souq
firebase apps:sdkconfig WEB <the App ID printed above>
```

Copy the printed config into `frontend/.env` (gitignored — copy `frontend/.env.example` as a starting point):

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

`frontend/src/lib/firebase.ts` reads these; `frontend/src/lib/buyerId.ts` uses them to sign in anonymously. The web API key here is not a secret — it's meant to ship in the client bundle, access is controlled by the Security Rules in step 4, not by hiding this key.

## 3. Enable Anonymous Authentication (manual, one click)

1. Open the [Authentication sign-in methods page](https://console.firebase.google.com/project/haggle-souq/authentication/providers) for this project.
2. Click **Anonymous**, toggle **Enable**, click **Save**.

No other sign-in provider is needed — see spec 002. Until this is enabled, `getBuyerId()` (`frontend/src/lib/buyerId.ts`) falls back to an in-memory id automatically — negotiating still works either way, this step only affects whether the buyer id survives a page reload.

## 4. Provision Cloud Storage (manual, one click)

New Firebase projects don't get a Storage bucket until you initialize the product once through the console (this can't be scripted for a brand-new project):

1. Open the [Storage page](https://console.firebase.google.com/project/haggle-souq/storage) for this project.
2. Click **Get started**, accept the default security rules prompt (they're overwritten in the next step anyway), and choose a bucket location close to you.

## 5. Deploy Storage security rules

Once the bucket exists (step 4), deploy the rules already checked into the repo:

```bash
firebase deploy --only storage
```

This applies [`storage.rules`](../storage.rules): public read under `/shops/**`, write closed entirely for that path (images are seeded manually, never uploaded by end users — see step 7). It also applies the newer `/user-shops/{uid}/**` block, which *does* allow writes, scoped to the authenticated uid that owns that path — that's what lets a visitor upload an image when creating their own store.

## 6. Provision Firestore and deploy its security rules

Like Storage, a brand-new Firebase project doesn't have a Firestore database until you create one once (this can't be scripted for a brand-new project):

1. Open the [Firestore page](https://console.firebase.google.com/project/haggle-souq/firestore) for this project.
2. Click **Create database**, choose **Native mode** and a location close to you (any default security rules prompt is overwritten by the next command anyway).

Once the database exists, deploy the rules already checked into the repo:

```bash
firebase deploy --only firestore
```

This applies [`firestore.rules`](../firestore.rules): public read, and create-only writes that must include a valid `createdByUid` matching the caller's own anonymous auth uid, a non-empty `name`, one of the four fixed `personaId` values, and at least one listing. Updates and deletes are always denied, even for the creator.

## 7. Seed shop/listing images

Images are not user-uploaded; seed them once via the console or `gsutil`, matching the paths each shop/listing expects:

```
/shops/{shopId}/avatar.{ext}
/shops/{shopId}/listings/{listingId}/{n}.{ext}
```

`shopId`/`listingId` must match the ids used in `agents/personas/*.json` and the frontend's shop/listing data (`frontend/src/data/shops.json`, added in the frontend-shell branch) — see spec 002 for the full mapping. This step is only for the 4 pre-seeded shops; visitor-created stores upload their own image through the app itself (spec 005), landing under `/user-shops/**` instead.

## 8. Hosting

Hosting config (`firebase.json`) is already set up to serve `frontend/dist` with a rewrite-all-to-`index.html` rule for client-side routing. There's nothing to provision manually here — once the frontend is built, deploying is just:

```bash
cd frontend && npm run build && cd ..
firebase deploy --only hosting
```

See [`docs/deployment.md`](deployment.md) for the full build-and-deploy flow.

## Verifying the setup

```bash
firebase projects:list           # confirms you're authenticated and the project exists
firebase deploy --only storage   # should succeed once step 4 is done
firebase deploy --only firestore # should succeed immediately, no manual step needed first
```

A fresh anonymous visitor should be able to load shop/listing images without any sign-in prompt, and attempting to write to `/shops/**` (or to `/shops/{shopId}` in Firestore with a mismatched `createdByUid`) from a client should be denied by the rules above.

### Negotiating with a visitor-created store locally

The local dev bridge (`agents/local_bridge.py`) needs to know which Firebase project to read the `shops` collection from in order to negotiate on a visitor-created store — set these before starting it:

```bash
export FIREBASE_PROJECT_ID=haggle-souq
export FIREBASE_API_KEY=<the same API key from frontend/.env>
```

Without these, negotiation still works for the 4 pre-seeded shops; only lookups for a visitor-created `shopId` will 404.
