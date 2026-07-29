#!/usr/bin/env bash
# Uploads the placeholder shop/listing images under assets/shops to Firebase
# Storage, matching the /shops/{shopId}/... layout required by storage.rules
# and docs/firebase-setup.md step 6. Requires `gsutil` (installed alongside
# firebase-tools / gcloud) and prior `gcloud auth login` / `firebase login`.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ASSETS_DIR="$SCRIPT_DIR/assets/shops"
ENV_FILE="$SCRIPT_DIR/../../frontend/.env"

BUCKET="${1:-}"
if [ -z "$BUCKET" ] && [ -f "$ENV_FILE" ]; then
  BUCKET="$(grep -m1 '^VITE_FIREBASE_STORAGE_BUCKET=' "$ENV_FILE" | cut -d '=' -f2- | tr -d '"'"'"' \r')"
fi

if [ -z "$BUCKET" ]; then
  echo "Usage: $0 <storage-bucket>" >&2
  echo "(or set VITE_FIREBASE_STORAGE_BUCKET in frontend/.env and omit the arg)" >&2
  exit 1
fi

echo "Uploading placeholder images to gs://$BUCKET/shops ..."
gsutil -m -h "Content-Type:image/svg+xml" cp -r "$ASSETS_DIR" "gs://$BUCKET/"

echo "Done. Verify with: gsutil ls -r gs://$BUCKET/shops"
