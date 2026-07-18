#!/bin/bash
# Deploy to Google Compute Engine (Free Tier e2-micro)
# Usage: ./deploy-compute.sh [PROJECT_ID] [ZONE] [INSTANCE_NAME]

set -e

PROJECT_ID=${1:-$(gcloud config get-value project)}
ZONE=${2:-us-central1-a}
INSTANCE_NAME=${3:-discord-bump-bot}

if [ -z "$PROJECT_ID" ]; then
    echo "Error: PROJECT_ID not set. Usage: ./deploy-compute.sh PROJECT_ID [ZONE] [INSTANCE_NAME]"
    exit 1
fi

echo "Deploying to Compute Engine..."
echo "Project: $PROJECT_ID"
echo "Zone: $ZONE"
echo "Instance: $INSTANCE_NAME"

# Check if instance exists
if gcloud compute instances describe $INSTANCE_NAME --zone=$ZONE --project=$PROJECT_ID &>/dev/null; then
    echo "Instance exists. Updating..."
    gcloud compute instances stop $INSTANCE_NAME --zone=$ZONE --project=$PROJECT_ID
else
    echo "Creating new instance..."
    # Create instance with Docker
    gcloud compute instances create-with-container $INSTANCE_NAME \
        --zone=$ZONE \
        --project=$PROJECT_ID \
        --container-image=gcr.io/$PROJECT_ID/discord-bump-bot \
        --container-restart-policy=always \
        --machine-type=e2-micro \
        --boot-disk-size=30GB \
        --boot-disk-type=pd-standard \
        --tags=http-server,https-server \
        --scopes=cloud-platform \
        --metadata=startup-script='#!/bin/bash
            # Install Docker if not present
            which docker || curl -fsSL https://get.docker.com | sh
            # Pull and run container
            docker pull gcr.io/'$PROJECT_ID'/discord-bump-bot:latest
            docker run -d --restart unless-stopped -p 8080:8080 \
                -e ACCOUNT_TOKEN=$(gcloud secrets versions access latest --secret=discord-token --project='$PROJECT_ID') \
                -e ADMIN_TOKEN=$(gcloud secrets versions access latest --secret=admin-token --project='$PROJECT_ID') \
                gcr.io/'$PROJECT_ID'/discord-bump-bot:latest'
fi

# Build and push Docker image
echo "Building Docker image..."
gcloud builds submit --tag gcr.io/$PROJECT_ID/discord-bump-bot .

# Start instance if it was stopped
gcloud compute instances start $INSTANCE_NAME --zone=$ZONE --project=$PROJECT_ID

# Get external IP
EXTERNAL_IP=$(gcloud compute instances describe $INSTANCE_NAME --zone=$ZONE --project=$PROJECT_ID --format='value(networkInterfaces[0].accessConfigs[0].natIP)')

echo ""
echo "Deployment complete!"
echo "Instance: $INSTANCE_NAME"
echo "External IP: $EXTERNAL_IP"
echo "Web UI: http://$EXTERNAL_IP:8080"
echo ""
echo "To set secrets (run once):"
echo "  gcloud secrets create discord-token --data-file=- <<< 'your_discord_token'"
echo "  gcloud secrets create admin-token --data-file=- <<< 'your_admin_token'"
echo ""
echo "To view logs:"
echo "  gcloud compute ssh $INSTANCE_NAME --zone=$ZONE --project=$PROJECT_ID --command='docker logs -f \$(docker ps -q)'"