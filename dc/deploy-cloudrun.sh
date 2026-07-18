#!/bin/bash
# Deploy to Google Cloud Run
# Usage: ./deploy-cloudrun.sh [PROJECT_ID] [REGION] [SERVICE_NAME]

set -e

PROJECT_ID=${1:-$(gcloud config get-value project)}
REGION=${2:-us-central1}
SERVICE_NAME=${3:-discord-bump-bot}

if [ -z "$PROJECT_ID" ]; then
    echo "Error: PROJECT_ID not set. Usage: ./deploy-cloudrun.sh PROJECT_ID [REGION] [SERVICE_NAME]"
    exit 1
fi

echo "Deploying to Cloud Run..."
echo "Project: $PROJECT_ID"
echo "Region: $REGION"
echo "Service: $SERVICE_NAME"

# Build and deploy
gcloud run deploy $SERVICE_NAME \
    --source . \
    --platform managed \
    --region $REGION \
    --project $PROJECT_ID \
    --allow-unauthenticated \
    --port 8080 \
    --memory 1Gi \
    --cpu 1 \
    --min-instances 0 \
    --max-instances 1 \
    --set-env-vars NODE_ENV=production \
    --set-secrets ACCOUNT_TOKEN=discord-token:latest,ADMIN_TOKEN=admin-token:latest

echo ""
echo "Deployment complete!"
echo "Service URL: $(gcloud run services describe $SERVICE_NAME --region $REGION --project $PROJECT_ID --format 'value(status.url)')"
echo ""
echo "To set secrets (run once):"
echo "  gcloud secrets create discord-token --data-file=- <<< 'your_discord_token'"
echo "  gcloud secrets create admin-token --data-file=- <<< 'your_admin_token'"