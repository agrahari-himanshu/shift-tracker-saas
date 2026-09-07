# Docker Setup & Named Domains

This project uses Docker Compose to manage development infrastructure with named domains for service identification.

## Network Architecture

### Named Network: `shift-tracker-net`

All services communicate through a dedicated bridge network for isolation and clarity:

```
shift-tracker-net (bridge)
├── shift-tracker-db (PostgreSQL)
├── shift-tracker-cache (Redis)
├── shift-tracker-adminer (Adminer UI)
└── shift-tracker-api (Optional container mode)
```

## Service Domains

### Inside Docker Network (Container-to-Container Communication)

Services can reach each other using their service names and FQDN:

| Service | Container Name | Short Name | FQDN | Port |
|---------|---|---|---|---|
| PostgreSQL | `shift-tracker-db` | `postgres` | `db.shift-tracker` | 5432 |
| Redis | `shift-tracker-cache` | `redis` | `cache.shift-tracker` | 6379 |
| Backend API | `shift-tracker-api` | `api` | `api.shift-tracker` | 3000 |
| Adminer UI | `shift-tracker-adminer` | N/A | N/A | 8080 |

### From Host Machine (External Access)

Development servers run on the host, accessing Docker services via localhost:

| Service | Access | Port |
|---------|--------|------|
| Backend API | `http://localhost:3000` | 3000 |
| PostgreSQL | `localhost` | 5432 |
| Redis | `localhost` | 6379 |
| Adminer UI | `http://localhost:8080` | 8080 |
| web-admin | `http://localhost:3001` | 3001 |
| web-platform | `http://localhost:3002` | 3002 |
| web-kiosk | `http://localhost:3003` | 3003 |

## Example Usage

### From within a Docker container

```bash
# Connect to database from another container
psql -h db.shift-tracker -U postgres -d shift_tracker

# Connect to Redis from another container
redis-cli -h cache.shift-tracker
```

### From host machine

```bash
# Connect to database from host
psql -h localhost -U postgres -d shift_tracker

# Connect to Redis from host
redis-cli -h localhost
```

## Database Roles

The PostgreSQL service creates two roles:

1. **Superuser** (`postgres:postgres`)
   - Used only for migrations
   - Environment variable: `PRISMA_DIRECT_URL`

2. **App User** (`shift_tracker_app:shift_tracker_app_dev`)
   - Used by the API at runtime
   - Cannot bypass Row-Level Security (RLS)
   - Environment variable: `DATABASE_URL`

## Volumes

Persistent data is stored in named Docker volumes:

- `shift-tracker-postgres-data` — PostgreSQL data
- `shift-tracker-redis-data` — Redis data

## Startup

```bash
# Start all services with named domains
pnpm run start-all

# Stop all services
pnpm run stop-all
```

## Inspecting the Network

```bash
# List all networks
docker network ls

# Inspect shift-tracker network
docker network inspect shift-tracker-net

# List running containers
docker ps

# View logs
docker-compose logs -f [service-name]
```

## Migration from Localhost

The original setup used individual `localhost` connections. The named domain approach provides:

- **Clarity**: Service names immediately identify their purpose (db.shift-tracker, cache.shift-tracker)
- **Scalability**: Easy to add new services to the network
- **Isolation**: Named network keeps project services separate from other Docker containers
- **Documentation**: Service domains are self-documenting in environment variables

Both approaches work—named domains are preferred for multi-service projects.
