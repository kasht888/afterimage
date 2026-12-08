#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${GCP_PROJECT:-project-a0de2796-ea26-43bb-980}"
REGION="${GCP_REGION:-asia-south1}"
SITE="${FIREBASE_SITE:-afterimage}"
TOKEN="$(gcloud auth print-access-token)"

gcloud services enable firebase.googleapis.com firebasehosting.googleapis.com --project="$PROJECT" --quiet

# Add Firebase to existing GCP project and wait a few seconds for provisioning
ADD_RESP="$(curl -s -X POST \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}:addFirebase" || true)"
if echo "$ADD_RESP" | grep -q '"name"'; then
  echo "Waiting 8s for Firebase project setup..."
  sleep 8
fi

# Claim the cleanest available .web.app site name
CHOSEN=""
for CANDIDATE in "$SITE" "after-image" "afterimage-ai" "afterimage-live" "the-afterimage" "afterimage-app" "afterimage-in"; do
  RESP="$(curl -s -w '\n%{http_code}' -X POST \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Content-Type: application/json" \
    "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites?siteId=${CANDIDATE}" \
    -d '{}')"
  CODE="$(echo "$RESP" | tail -n1)"
  if [ "$CODE" = "200" ] || [ "$CODE" = "201" ]; then
    CHOSEN="$CANDIDATE"
    break
  fi
  OWN="$(curl -s -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer ${TOKEN}" \
    "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites/${CANDIDATE}")"
  if [ "$OWN" = "200" ]; then
    CHOSEN="$CANDIDATE"
    break
  fi
  echo "  (${CANDIDATE} -> HTTP ${CODE})"
done

if [ -z "$CHOSEN" ]; then
  echo "Last error: $(echo "$RESP" | head -n 5)"
  echo "Pass a custom name: FIREBASE_SITE=yourname bash afterimage/setup-firebase-url.sh"
  exit 1
fi

echo "Claimed Firebase Hosting site: https://${CHOSEN}.web.app"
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
