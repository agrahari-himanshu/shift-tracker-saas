#!/bin/bash

# Shift Tracker SaaS - Full Stack Shutdown Script
# Stops all running services and Docker containers

set -e

echo "🛑 Stopping Shift Tracker SaaS Full Stack..."
echo ""

# Colors
RED='\033[0;31m'
BLUE='\033[0;34m'
GREEN='\033[0;32m'
NC='\033[0m'

# Kill running dev servers
echo -e "${BLUE}⏹️  Stopping development servers...${NC}"
pkill -f "pnpm.*dev" || true
pkill -f "nest start" || true
pkill -f "vite" || true
sleep 1
echo -e "${GREEN}✅ Dev servers stopped${NC}"

# Stop Docker containers
echo -e "${BLUE}🐳 Stopping Docker containers...${NC}"
docker-compose down --remove-orphans 2>/dev/null || true
echo -e "${GREEN}✅ Docker containers stopped${NC}"

echo ""
echo -e "${GREEN}✨ All services stopped successfully!${NC}"
echo ""
echo -e "${BLUE}To start everything again, run:${NC}"
echo -e "  ${GREEN}pnpm run start-all${NC}"
