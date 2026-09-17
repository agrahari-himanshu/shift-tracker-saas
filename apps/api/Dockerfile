# Build stage
FROM node:24-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy workspace files
COPY pnpm-workspace.yaml package.json ./
COPY packages/config ./packages/config
COPY apps/api ./apps/api
COPY prisma ./prisma

# Install pnpm and dependencies
RUN npm install -g pnpm@^10
RUN pnpm install --frozen-lockfile

# Generate Prisma client
RUN pnpm --filter api exec prisma generate

# Build application
RUN pnpm --filter api build

# Runtime stage
FROM node:24-alpine AS runtime

WORKDIR /app

# Install runtime dependencies (runtime only)
RUN apk add --no-cache dumb-init

# Copy workspace files for runtime
COPY pnpm-workspace.yaml package.json ./
COPY packages/config ./packages/config
COPY prisma ./prisma

# Install pnpm and production dependencies
RUN npm install -g pnpm@^10
RUN pnpm install --frozen-lockfile --prod

# Generate Prisma client for runtime
RUN pnpm --filter api exec prisma generate

# Copy built application from builder
COPY --from=builder /app/apps/api/dist /app/apps/api/dist

# Set environment
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

EXPOSE 3000

ENTRYPOINT ["/sbin/dumb-init", "--"]
CMD ["node", "apps/api/dist/main.js"]
