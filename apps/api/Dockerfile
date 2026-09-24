# Build stage
FROM node:24-alpine AS builder

WORKDIR /app

# Install build dependencies. openssl (the CLI, not just libssl.so.3 which the base
# image already has) matters here: Prisma's engine-detection script shells out to
# `openssl version` to pick the right query-engine binary — without it present, it
# silently defaults to the wrong (openssl-1.1.x) engine on this Alpine version.
RUN apk add --no-cache python3 make g++ openssl

# Copy workspace files (all packages, since apps/api depends on most of them and pnpm
# needs every workspace member present to resolve the lockfile)
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/api ./apps/api
COPY prisma ./prisma

# Install pnpm and dependencies
RUN npm install -g pnpm@^10
RUN pnpm install --frozen-lockfile

# Generate Prisma client
RUN pnpm exec prisma generate --schema=prisma/schema.prisma

# Build application
RUN pnpm --filter api build

# Runtime stage
FROM node:24-alpine AS runtime

WORKDIR /app

# Install runtime dependencies (runtime only) — see the builder stage's comment on
# why openssl (the CLI) is required, not optional, for the Prisma engine to load.
RUN apk add --no-cache dumb-init openssl

# Copy workspace files for runtime (all packages, same reason as the builder stage).
# apps/api/package.json matters beyond dependency resolution: it's the nearest
# package.json to the compiled dist output, and its absence of a "type" field (unlike
# the workspace root's "type": "module") is what makes Node load the CommonJS output
# nest build produces as CommonJS instead of failing as an ES module.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/api/package.json ./apps/api/package.json
COPY prisma ./prisma

# Install pnpm and production dependencies
RUN npm install -g pnpm@^10
RUN pnpm install --frozen-lockfile --prod

# Generate Prisma client for runtime (prisma CLI is a devDependency, not installed by
# the --prod install above, so use a global install of just the CLI to run generate)
RUN npm install -g prisma@^5 && prisma generate --schema=prisma/schema.prisma

# Copy built application from builder
COPY --from=builder /app/apps/api/dist /app/apps/api/dist

# Set environment
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

EXPOSE 3000

ENTRYPOINT ["/usr/bin/dumb-init", "--"]

# Default target: the HTTP (`web`) process. Same image also runs as a dedicated worker
# process (INFRASTRUCTURE_FDD §12 / TDD §16, 2026-09-24 revision note) by overriding the
# command at deploy time — no separate image/build needed:
#
#   docker run -e WORKER_MODE=worker <image> node apps/api/dist/apps/api/src/worker.main.js
#
# The future ECS worker-service compute template (not built here) is expected to set
# `WORKER_MODE=worker` and override CMD this way; it must not also disable the container's
# HEALTHCHECK above, since that check hits an HTTP `/health` route the worker process never
# opens — the worker service's own ECS task definition should use a process-liveness check
# instead (e.g. a container-level `HEALTHCHECK NONE` override or an ECS-native check), not
# this Dockerfile's HTTP one.
CMD ["node", "apps/api/dist/apps/api/src/main.js"]
