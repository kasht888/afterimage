#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${GCP_PROJECT:-project-a0de2796-ea26-43bb-980}"
REGION="${GCP_REGION:-asia-south1}"
SA="afterimage@${PROJECT}.iam.gserviceaccount.com"

gcloud run deploy afterimage \
  --source . \
  --region "$REGION" \
  --project "$PROJECT" \
  --service-account "$SA" \
  --allow-unauthenticated \
  --memory 512Mi \
  --concurrency 40 \
  --set-env-vars "^@^VERTEX_USE_METADATA=1@VERTEX_PROJECT_ID=${PROJECT}@VERTEX_LOCATION=global@VERTEX_MODELS=gemini-3.5-flash,gemini-4-hydrogen"
