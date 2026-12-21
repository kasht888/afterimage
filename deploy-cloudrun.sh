#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${GCP_PROJECT:-project-a0de2796-ea26-43bb-980}"
REGION="${GCP_REGION:-asia-south1}"
SA="afterimage@${PROJECT}.iam.gserviceaccount.com"

# Ensure default Cloud Build compute SA can read uploaded source & push images
PNUM="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
BUILD_SA="${PNUM}-compute@developer.gserviceaccount.com"
for ROLE in roles/cloudbuild.builds.builder roles/storage.objectAdmin roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding "$PROJECT" \
    --member="serviceAccount:${BUILD_SA}" \
    --role="$ROLE" \
    --quiet >/dev/null
done

# Create permanent GCS bucket for /data (logs + sessions) and grant app SA access
BUCKET="afterimage-data-${PNUM}"
if ! gcloud storage buckets describe "gs://${BUCKET}" --project="$PROJECT" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${BUCKET}" \
    --project="$PROJECT" \
    --location="$REGION" \
    --uniform-bucket-level-access \
    --quiet
fi
gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" \
  --member="serviceAccount:${SA}" \
  --role="roles/storage.objectAdmin" \
  --quiet >/dev/null

ENV_VARS="VERTEX_USE_METADATA=1@VERTEX_PROJECT_ID=${PROJECT}@VERTEX_LOCATION=global@VERTEX_MODELS=gemini-3.5-flash-lite@PUBLIC_URL=${PUBLIC_URL:-https://afterimage.web.app}@ADMIN_LOG_KEY=${ADMIN_LOG_KEY:-sandylan69}"
if [ -n "${FIREBASE_API_KEY:-}" ]; then
  ENV_VARS="${ENV_VARS}@FIREBASE_API_KEY=${FIREBASE_API_KEY}"
fi
if [ -n "${FIREBASE_PROJECT_ID:-}" ]; then
  ENV_VARS="${ENV_VARS}@FIREBASE_PROJECT_ID=${FIREBASE_PROJECT_ID}"
fi
if [ -n "${FIREBASE_AUTH_DOMAIN:-}" ]; then
  ENV_VARS="${ENV_VARS}@FIREBASE_AUTH_DOMAIN=${FIREBASE_AUTH_DOMAIN}"
fi
if [ -n "${FIREBASE_APP_ID:-}" ]; then
  ENV_VARS="${ENV_VARS}@FIREBASE_APP_ID=${FIREBASE_APP_ID}"
fi
for K in SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM RESEND_API_KEY; do
  if [ -n "${!K:-}" ]; then
    ENV_VARS="${ENV_VARS}@${K}=${!K}"
  fi
done

gcloud run deploy afterimage \
  --source . \
  --region "$REGION" \
  --project "$PROJECT" \
  --service-account "$SA" \
  --execution-environment gen2 \
  --add-volume "name=data-vol,type=cloud-storage,bucket=${BUCKET}" \
  --add-volume-mount "volume=data-vol,mount-path=/data" \
  --allow-unauthenticated \
  --memory 512Mi \
  --concurrency 40 \
  --update-env-vars "^@^${ENV_VARS}"
