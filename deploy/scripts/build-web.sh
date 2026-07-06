#!/bin/bash
#
# Build frontend only (@taolong/web) for hot deployment.
# Output: apps/web/out/
# This script is designed to run on the host machine, not inside the container.
# The resulting apps/web/out/ directory is then mounted into the running container.
#
# Usage:
#   ./deploy/scripts/build-web.sh
#   # Result: apps/web/out/ is ready to be served by the running container
#
# For hot deployment workflow, see 配置说明.md § "前端热更新部署工作流".
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_ROOT"

echo "[build-web] Checking Node.js..."
if ! command -v node &>/dev/null; then
  echo "[build-web] ERROR: Node.js is not installed." >&2
  echo "[build-web] Install it via: https://nodejs.org" >&2
  exit 1
fi

echo "[build-web] Node.js version: $(node --version)"

# Ensure pnpm is available
if ! command -v pnpm &>/dev/null; then
  echo "[build-web] Enabling corepack for pnpm..."
  corepack enable 2>/dev/null || {
    echo "[build-web] ERROR: pnpm not found and corepack failed." >&2
    echo "[build-web] Install pnpm: npm install -g pnpm" >&2
    exit 1
  }
fi

echo "[build-web] pnpm version: $(pnpm --version)"

# Install dependencies if node_modules is missing
if [ ! -d "node_modules" ]; then
  echo "[build-web] Installing dependencies..."
  pnpm install --no-frozen-lockfile --ignore-scripts --filter '!@taolong/desktop' --filter '!@taolong/packaged' --filter '!@taolong/tools-pack'
fi

echo "[build-web] Building @taolong/web..."
pnpm --filter '@taolong/web' build

echo "[build-web] Build complete: apps/web/out/"
if [ -d "apps/web/out" ]; then
  FILE_COUNT=$(find apps/web/out -type f | wc -l)
  echo "[build-web] Output: $FILE_COUNT files in apps/web/out/"
else
  echo "[build-web] WARNING: apps/web/out/ was not created. Check for build errors." >&2
  exit 1
fi
