#!/bin/bash
# deploy-docker.sh - Build and deploy Docker image for ai.taolong.com
# Usage: ./deploy-docker.sh [OPTIONS]
#   --force     Force rebuild even without git changes
#   --noupdate  Don't restart the container after build

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
REGISTRY="${REGISTRY:-registry.cn-beijing.aliyuncs.com}"
IMAGE_NAME="${IMAGE_NAME:-taolong/open-design}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
FORCE_REBUILD=false
NO_UPDATE=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --force)
            FORCE_REBUILD=true
            shift
            ;;
        --noupdate)
            NO_UPDATE=true
            shift
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

cd "$PROJECT_DIR"

echo "=== Docker Deployment Script ==="
echo "Project: $PROJECT_DIR"
echo "Registry: $REGISTRY"
echo "Image: $IMAGE_NAME:$IMAGE_TAG"
echo ""

# Check for changes
if [ "$FORCE_REBUILD" = false ]; then
    echo "Checking for changes in apps/daemon, apps/web, packages..."
    if git diff --quiet HEAD origin/main -- apps/daemon apps/web packages deploy/Dockerfile deploy/docker-compose.yml 2>/dev/null; then
        echo "No changes detected. Use --force to rebuild anyway."
        exit 0
    fi
    echo "Changes detected!"
fi

# Login to registry (if credentials available)
if [ -n "${ALIYUN_REGISTRY_ACCESS_KEY:-}" ]; then
    echo "Logging in to registry..."
    echo "$ALIYUN_REGISTRY_ACCESS_KEY" | docker login "$REGISTRY" -u "$ALIYUN_REGISTRY_USERNAME" --password-stdin
fi

# Build image
echo "Building Docker image..."
docker build \
    -f deploy/Dockerfile \
    -t "$IMAGE_NAME:$IMAGE_TAG" \
    -t "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG" \
    .

# Push to registry (optional - only if credentials are configured)
if [ -n "${ALIYUN_REGISTRY_ACCESS_KEY:-}" ] && [ -n "${ALIYUN_REGISTRY_USERNAME:-}" ]; then
    echo "Pushing to registry..."
    docker push "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG"
    docker push "$REGISTRY/$IMAGE_NAME:latest"
else
    echo "Skipping push - ALIYUN_REGISTRY_ACCESS_KEY not configured"
    echo "Local image available as: $IMAGE_NAME:$IMAGE_TAG"
fi

# Update local image tag
docker tag "$IMAGE_NAME:$IMAGE_TAG" taolong:dev

# docker-compose may intentionally pin a recovery/incident tag. Keep that
# runtime tag aligned with the image we just built before recreating services.
COMPOSE_IMAGE="$(sed -nE 's/^[[:space:]]*image:[[:space:]]*([^[:space:]#]+).*/\1/p' deploy/docker-compose.yml | head -n 1)"
if [ -n "$COMPOSE_IMAGE" ] && [ "$COMPOSE_IMAGE" != "$IMAGE_NAME:$IMAGE_TAG" ]; then
    echo "Aligning compose image tag: $COMPOSE_IMAGE"
    docker tag "$IMAGE_NAME:$IMAGE_TAG" "$COMPOSE_IMAGE"
fi

# Restart container
if [ "$NO_UPDATE" = false ]; then
    echo "Restarting container..."
    cd "$PROJECT_DIR"
    docker-compose -f deploy/docker-compose.yml down
    docker-compose -f deploy/docker-compose.yml up -d --force-recreate
    
    # Wait for container to be healthy
    echo "Waiting for container to be healthy..."
    sleep 10
    
    # Check health
    for i in {1..10}; do
        if curl -sf http://127.0.0.1:7456/api/health > /dev/null 2>&1; then
            echo "Container is healthy!"
            break
        fi
        echo "Waiting... ($i/10)"
        sleep 5
    done
    
    # Test API
    echo "Testing API endpoints..."
    curl -sf http://127.0.0.1:7456/api/health && echo " ✓ /api/health"
    curl -sf http://127.0.0.1:7456/api/usage/quotas && echo " ✓ /api/usage/quotas"
fi

# Cleanup
echo "Cleaning up..."
docker rmi $(docker images -f "dangling=true" -q) 2>/dev/null || true

echo ""
echo "=== Deployment Complete ==="
echo "Image: $REGISTRY/$IMAGE_NAME:$IMAGE_TAG"
