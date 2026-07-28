# Firebase Setup

Haggle Souq uses Firebase for exactly three things: **Anonymous Authentication**, **Cloud Storage** (shop/listing imagery), and **Hosting** (serving the built frontend). There is no Firestore, no Realtime Database, and no Cloud Functions — see [`specs/002-firebase-data-model/spec.md`](../specs/002-firebase-data-model/spec.md) for why.

The project (`haggle-souq`) and its config files (`.firebaserc`, `firebase.json`, `storage.rules`) already exist in this repo. Two steps below require a one-time click in the Firebase Console, since they can't be provisioned headlessly for a brand-new project — everything else is a CLI command.

## 1. Prerequisites

```bash
npm install -g firebase-tools   # if you don't already have it
firebase login
firebase use haggle-souq        # picks up .firebaserc's default project
```

## 2. Enable Anonymous Authentication (manual, one click)

1. Open the [Authentication sign-in methods page](https://console.firebase.google.com/project/haggle-souq/authentication/providers) for this project.
2. Click **Anonymous**, toggle **Enable**, click **Save**.

No other sign-in provider is needed — see spec 002.

## 3. Provision Cloud Storage (manual, one click)

New Firebase projects don't get a Storage bucket until you initialize the product once through the console (this can't be scripted for a brand-new project):

1. Open the [Storage page](https://console.firebase.google.com/project/haggle-souq/storage) for this project.
2. Click **Get started**, accept the default security rules prompt (they're overwritten in the next step anyway), and choose a bucket location close to you.

## 4. Deploy Storage security rules

Once the bucket exists (step 3), deploy the rules already checked into the repo:

```bash
firebase deploy --only storage
```

This applies [`storage.rules`](../storage.rules): public read under `/shops/**`, write closed entirely (images are seeded manually, never uploaded by end users — see step 5).

## 5. Seed shop/listing images

Images are not user-uploaded; seed them once via the console or `gsutil`, matching the paths each shop/listing expects:

```
/shops/{shopId}/avatar.{ext}
/shops/{shopId}/listings/{listingId}/{n}.{ext}
```

`shopId`/`listingId` must match the ids used in `agents/personas/*.json` and the frontend's shop/listing data (`frontend/src/data/shops.json`, added in the frontend-shell branch) — see spec 002 for the full mapping.

## 6. Hosting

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
