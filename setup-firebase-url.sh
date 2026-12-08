#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${GCP_PROJECT:-project-a0de2796-ea26-43bb-980}"
REGION="${GCP_REGION:-asia-south1}"
SITE="${FIREBASE_SITE:-afterimage}"

gcloud services enable firebase.googleapis.com firebasehosting.googleapis.com --project="$PROJECT" --quiet

# Add Firebase to existing GCP project (idempotent)
curl -sf -X POST \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}:addFirebase" >/dev/null 2>&1 || true

# Claim the cleanest available .web.app site name
CHOSEN=""
for CANDIDATE in "$SITE" "after-image" "afterimage-app" "afterimage-drift"; do
  RESP="$(curl -s -w '\n%{http_code}' -X POST \
    -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    -H "Content-Type: application/json" \
    "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites?siteId=${CANDIDATE}" \
    -d '{}')"
  CODE="$(echo "$RESP" | tail -n1)"
  if [ "$CODE" = "200" ] || [ "$CODE" = "201" ]; then
    CHOSEN="$CANDIDATE"
    break
  fi
  # Check if this project already owns this site
  OWN="$(curl -s -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites/${CANDIDATE}")"
  if [ "$OWN" = "200" ]; then
    CHOSEN="$CANDIDATE"
    break
  fi
done

if [ -z "$CHOSEN" ]; then
  echo "Could not claim a default site name. Pass FIREBASE_SITE=yourname bash afterimage/setup-firebase-url.sh"
  exit 1
fi

echo "Using Firebase Hosting site: https://${CHOSEN}.web.app"
mkdir -p .firebase-empty
cat > firebase.json <<EOF
{
  "hosting": {
    "site": "${CHOSEN}",
    "public": ".firebase-empty",
    "rewrites": [
      {
        "source": "**",
        "run": {
          "serviceId": "afterimage",
          "region": "${REGION}"
        }
      }
    ]
  }
}
EOF

npx --yes firebase-tools deploy --only hosting --project "$PROJECT" --non-interactive
echo ""
echo "LIVE CLEAN URL: https://${CHOSEN}.web.app"
echo "LIVE LOGS URL:  https://${CHOSEN}.web.app/admin/logs"
