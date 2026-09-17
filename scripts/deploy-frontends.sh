#!/usr/bin/env bash
# Builds each Vite frontend and syncs its dist/ to the matching S3 bucket from
# infra/cloudformation/03-static-sites.yaml.
#
# Usage:
#   ./scripts/deploy-frontends.sh
#
# Bucket names default to the CloudFormation template's defaults; override via env vars
# if you deployed with custom --parameter-overrides.

set -euo pipefail

WEB_ADMIN_BUCKET="${WEB_ADMIN_BUCKET:-shift-tracker-web-admin}"
WEB_PLATFORM_BUCKET="${WEB_PLATFORM_BUCKET:-shift-tracker-web-platform}"
WEB_KIOSK_BUCKET="${WEB_KIOSK_BUCKET:-shift-tracker-web-kiosk}"

deploy_app() {
  local app="$1"
  local bucket="$2"

  echo "Building ${app} ..."
  pnpm --filter "${app}" build

  echo "Syncing ${app}/dist to s3://${bucket} ..."
  aws s3 sync "apps/${app}/dist" "s3://${bucket}" --delete
}

deploy_app web-admin "${WEB_ADMIN_BUCKET}"
deploy_app web-platform "${WEB_PLATFORM_BUCKET}"
deploy_app web-kiosk "${WEB_KIOSK_BUCKET}"

echo "Done."
