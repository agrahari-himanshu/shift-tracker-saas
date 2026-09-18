#!/usr/bin/env bash
# Deploys the api + postgres + redis containers to the minimal-cost EC2 host.
#
# Usage:
#   HOST=<instance-public-ip> KEY=<path-to-pem> ./scripts/deploy-api.sh
#
# Assumes:
#   - The 01-network.yaml / 02-compute.yaml CloudFormation stacks are deployed.
#   - .env (repo root) and apps/api/.env already exist on the instance (created
#     manually, chmod 600) — see infra/cloudformation/README.md. This script does not
#     create or overwrite either of them.

set -euo pipefail

HOST="${HOST:?Set HOST to the EC2 instance public IP}"
KEY="${KEY:?Set KEY to the path of the SSH private key (.pem)}"
REMOTE_USER="${REMOTE_USER:-ec2-user}"
REMOTE_DIR="${REMOTE_DIR:-/home/${REMOTE_USER}/shift-tracker-saas}"

echo "Syncing repo to ${REMOTE_USER}@${HOST}:${REMOTE_DIR} ..."
rsync -az --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '**/dist' \
  --exclude '**/node_modules' \
  --exclude '.env' \
  --exclude 'apps/api/.env' \
  -e "ssh -i ${KEY} -o StrictHostKeyChecking=accept-new" \
  ./ "${REMOTE_USER}@${HOST}:${REMOTE_DIR}/"

echo "Building and starting containers on the instance ..."
ssh -i "${KEY}" -o StrictHostKeyChecking=accept-new "${REMOTE_USER}@${HOST}" \
  "cd ${REMOTE_DIR} && docker compose -f docker-compose.prod.yml up -d --build"

echo "Done. Check health with: curl http://${HOST}:3000/health"
echo "First deploy against a fresh database? Run migrations — see 'First-time database"
echo "setup' in infra/cloudformation/README.md."
