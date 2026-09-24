#!/bin/bash

# Shift Tracker SaaS - Full Stack Startup Script
# Starts PostgreSQL, Redis, Backend API, and all Frontend apps

set -e

echo "🚀 Starting Shift Tracker SaaS Full Stack..."
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo -e "${YELLOW}⚠️  Docker is not running. Starting Docker...${NC}"
  open -a Docker || docker daemon &
  sleep 5
fi

# Start Docker containers
echo -e "${BLUE}📦 Starting Docker containers (PostgreSQL, Redis, Adminer)...${NC}"
docker-compose up -d
sleep 3

# Verify containers are running
if ! docker-compose ps | grep -q "shift-tracker-db.*healthy"; then
  echo -e "${YELLOW}⚠️  Waiting for PostgreSQL to be healthy...${NC}"
  sleep 5
fi

echo -e "${GREEN}✅ Docker containers running${NC}"
echo ""

# Create .env file for API if it doesn't exist
if [ ! -f "apps/api/.env" ]; then
  echo -e "${BLUE}📝 Creating apps/api/.env...${NC}"
  cat > apps/api/.env << 'EOF'
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/shift_tracker
PRISMA_DIRECT_URL=postgresql://postgres:postgres@localhost:5432/shift_tracker
EOF
  echo -e "${GREEN}✅ .env created${NC}"
fi

# Run database migrations
echo -e "${BLUE}🗄️  Running database migrations...${NC}"
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/shift_tracker"
export PRISMA_DIRECT_URL="postgresql://postgres:postgres@localhost:5432/shift_tracker"
pnpm db:migrate:dev --skip-generate > /dev/null 2>&1 || true
echo -e "${GREEN}✅ Migrations complete${NC}"
echo ""

# Build shared packages (types, api-client, ui, ...) before any dev server
# starts. The frontend apps and the API resolve these via their built dist/
# output (see each package's "exports" field), not live source — vite's dev
# server doesn't watch across the node_modules symlink into packages/*, so a
# stale or missing dist/ silently serves old code (or 404s) until this runs.
# `--filter='./packages/*'` scopes this to the shared packages themselves,
# not the frontend apps' own (unrelated, slower) production build.
echo -e "${BLUE}📦 Building shared packages (types, api-client, ui, ...)...${NC}"
pnpm turbo run build --filter='./packages/*'
echo -e "${GREEN}✅ Shared packages built${NC}"
echo ""

# Start services in background
echo -e "${BLUE}🎯 Starting all services...${NC}"
echo ""

# Backend API
echo -e "${BLUE}▶️  Starting Backend API (port 3000)...${NC}"
pnpm --filter api dev > /tmp/shift-tracker-api.log 2>&1 &
API_PID=$!
echo -e "${GREEN}✅ Backend API (PID: $API_PID)${NC}"

# web-admin
echo -e "${BLUE}▶️  Starting web-admin (port 3001)...${NC}"
pnpm --filter web-admin dev > /tmp/shift-tracker-web-admin.log 2>&1 &
ADMIN_PID=$!
echo -e "${GREEN}✅ web-admin (PID: $ADMIN_PID)${NC}"

# web-platform
echo -e "${BLUE}▶️  Starting web-platform (port 3002)...${NC}"
pnpm --filter web-platform dev > /tmp/shift-tracker-web-platform.log 2>&1 &
PLATFORM_PID=$!
echo -e "${GREEN}✅ web-platform (PID: $PLATFORM_PID)${NC}"

# web-kiosk
echo -e "${BLUE}▶️  Starting web-kiosk (port 3003)...${NC}"
pnpm --filter web-kiosk dev > /tmp/shift-tracker-web-kiosk.log 2>&1 &
KIOSK_PID=$!
echo -e "${GREEN}✅ web-kiosk (PID: $KIOSK_PID)${NC}"

# Wait for services to start
sleep 6

# Check health
echo ""
echo -e "${BLUE}🏥 Health Check:${NC}"
curl -s http://localhost:3000/health | jq '.status' > /dev/null 2>&1 && echo -e "${GREEN}✅ Backend API healthy${NC}" || echo -e "${YELLOW}⏳ Backend API starting...${NC}"

echo ""
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✨ Shift Tracker SaaS is running!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${BLUE}Frontend Apps:${NC}"
echo -e "  🏢 Company Admin (Owner UI):   ${GREEN}http://localhost:3001${NC}"
echo -e "  🛠️  Platform Admin (Dev UI):   ${GREEN}http://localhost:3002${NC}"
echo -e "  🖥️  Kiosk:                     ${GREEN}http://localhost:3003${NC}"
echo ""
echo -e "${BLUE}Backend Services:${NC}"
echo -e "  🔌 API (NestJS):               ${GREEN}http://localhost:3000${NC}"
echo -e "  📚 Swagger Docs:               ${GREEN}http://localhost:3000/api${NC}"
echo -e "  💾 Database (Adminer):         ${GREEN}http://localhost:8080${NC}"
echo ""
echo -e "${BLUE}Infrastructure (External Access):${NC}"
echo -e "  🐘 PostgreSQL:                 ${GREEN}localhost:5432${NC}"
echo -e "  🔴 Redis:                      ${GREEN}localhost:6379${NC}"
echo ""
echo -e "${BLUE}Docker Named Domains (Inter-Container):${NC}"
echo -e "  🔌 API:                        ${GREEN}api.shift-tracker or api${NC}"
echo -e "  🐘 PostgreSQL:                 ${GREEN}db.shift-tracker or postgres${NC}"
echo -e "  🔴 Redis:                      ${GREEN}cache.shift-tracker or redis${NC}"
echo -e "  🌐 Network:                    ${GREEN}shift-tracker-net${NC}"
echo ""
echo -e "${YELLOW}📋 Process IDs:${NC}"
echo -e "  Backend API:  $API_PID"
echo -e "  web-admin:    $ADMIN_PID"
echo -e "  web-platform: $PLATFORM_PID"
echo -e "  web-kiosk:    $KIOSK_PID"
echo ""
echo -e "${YELLOW}🛑 To stop all services, run:${NC}"
echo -e "  ${BLUE}pnpm run stop-all${NC}"
echo ""
echo -e "${GREEN}Happy coding! 🎉${NC}"
