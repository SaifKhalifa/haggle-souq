# Firebase Setup

Haggle Souq uses Firebase for exactly three things: **Anonymous Authentication**, **Cloud Storage** (shop/listing imagery), and **Hosting** (serving the built frontend). There is no Firestore, no Realtime Database, and no Cloud Functions — see [`specs/002-firebase-data-model/spec.md`](../specs/002-firebase-data-model/spec.md) for why.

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

This applies [`storage.rules`](../storage.rules): public read under `/shops/**`, write closed entirely (images are seeded manually, never uploaded by end users — see step 6).

## 6. Seed shop/listing images

Images are not user-uploaded; seed them once via the console or `gsutil`, matching the paths each shop/listing expects:

```
/shops/{shopId}/avatar.{ext}
/shops/{shopId}/listings/{listingId}/{n}.{ext}
```

`shopId`/`listingId` must match the ids used in `agents/personas/*.json` and the frontend's shop/listing data (`frontend/src/data/shops.json`, added in the frontend-shell branch) — see spec 002 for the full mapping.

## 7. Hosting

Hosting config (`firebase.json`) is already set up to serve `frontend/dist` with a rewrite-all-to-`index.html` rule for client-side routing. There's nothing to provision manually here — once the frontend is built, deploying is just:

```bash
cd frontend && npm run build && cd ..
firebase deploy --only hosting
```

See [`docs/deployment.md`](deployment.md) for the full build-and-deploy flow.

## Verifying the setup

```bash
firebase projects:list          # confirms you're authenticated and the project exists
firebase deploy --only storage  # should succeed once step 3 is done
```

A fresh anonymous visitor should be able to load shop/listing images without any sign-in prompt, and attempting to write to `/shops/**` from a client should be denied by the rules above.
