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

gcloud run deploy afterimage \
  --source . \
  --region "$REGION" \
  --project "$PROJECT" \
  --service-account "$SA" \
  --allow-unauthenticated \
  --memory 512Mi \
  --concurrency 40 \
  --set-env-vars "^@^VERTEX_USE_METADATA=1@VERTEX_PROJECT_ID=${PROJECT}@VERTEX_LOCATION=global@VERTEX_MODELS=gemini-3.5-flash-lite,gemini-3.5-flash@ADMIN_LOG_KEY=${ADMIN_LOG_KEY:-sandylan69}"
