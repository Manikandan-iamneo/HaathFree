#!/usr/bin/env bash
# Deploy HaathFree with Gemini Live mode to Cloud Run.
#   scripts/deploy-cloudrun.sh <project-id> [region]
#
# The project is always passed explicitly, never taken from gcloud's default.
# The service runs as its own service account that may only call Vertex AI;
# Gemini is reached with that account's token, so no API key is stored.
# The rider agent runs on ADK inside the same container (GEMINI_ENGINE=adk);
# set ENGINE=direct to talk to the Gemini Live API without ADK.
# CPU stays allocated while an instance is up: the ADK agent starts in the
# background and holds live sessions; with zero minimum instances an idle
# service still costs nothing.
# One instance at most: the demo keeps its state in memory and the rider,
# customer and ops screens must all reach the same instance.
set -euo pipefail

PROJECT="${1:?usage: scripts/deploy-cloudrun.sh <project-id> [region]}"
REGION="${2:-asia-south1}"
SERVICE=haathfree
SA="haathfree-run@${PROJECT}.iam.gserviceaccount.com"
ENGINE="${ENGINE:-adk}"
cd "$(dirname "$0")/.."

echo "Project ${PROJECT}, region ${REGION}, account $(gcloud config get-value account 2>/dev/null)"

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com aiplatform.googleapis.com --project "$PROJECT"

if ! gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1; then
  gcloud iam service-accounts create haathfree-run --display-name "HaathFree on Cloud Run" --project "$PROJECT"
fi
gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:${SA}" --role roles/aiplatform.user --condition None >/dev/null

gcloud run deploy "$SERVICE" \
  --project "$PROJECT" --region "$REGION" \
  --source . --quiet \
  --service-account "$SA" \
  --allow-unauthenticated \
  --min-instances 0 --max-instances 1 \
  --cpu 1 --memory 1Gi --concurrency 80 \
  --no-cpu-throttling --cpu-boost \
  --timeout 3600 \
  --session-affinity \
  --set-env-vars "GOOGLE_CLOUD_PROJECT=${PROJECT},GEMINI_LOCATION=${REGION},GEMINI_ENGINE=${ENGINE}"

URL=$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)')
echo
echo "Rider (Gemini Live): ${URL}/gemini"
echo "Customer:            ${URL}/customer"
echo "Ops:                 ${URL}/ops"
