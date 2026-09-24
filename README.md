# Shift Tracker SaaS — Local Dev

## Start / stop everything

```
pnpm run start-all   # Docker (Postgres/Redis/Adminer), API, web-admin, web-platform
pnpm --filter web-kiosk dev   # web-kiosk is not started by start-all.sh — run separately
pnpm run stop-all
```

## Apps

| App | URL | Purpose |
|---|---|---|
| web-admin | http://localhost:3001 | Company Owner UI |
| web-platform | http://localhost:3002 | Platform Admin UI |
| web-kiosk | http://localhost:3003 | Staff PIN clock-in/out kiosk |
| API (Swagger) | http://localhost:3000/api/docs | Backend API docs |
| Adminer | http://localhost:8080 | DB browser (Postgres: `postgres`/`postgres`, db `shift_tracker`) |

## Seeded credentials (local dev only — do not reuse these values anywhere real)

### Platform Admin (web-platform login)
Seeded via `pnpm --filter api seed:platform-admin --email=... --password=...` (not run automatically — no default account exists until you run it).

| Field | Value |
|---|---|
| Email | `platform-admin@shift-tracker.local` |
| Password | `PlatformAdmin@123` |

### Company Owner (web-admin login)
No seed script exists for this — created here via the real `POST /auth/signup` flow.

| Field | Value |
|---|---|
| Company | Acme Demo Co |
| Email | `owner@shift-tracker.local` |
| Password | `OwnerPass@123` |

### Kiosk staff (web-kiosk PIN login)
Created via `POST /restaurants` + `POST /restaurants/:id/staff` under the Owner account above.

| Field | Value |
|---|---|
| Restaurant | Main Location |
| Staff name | Jane Kiosk |
| PIN | `1234` |

### Bulk demo/test dataset (multiple companies, restaurants, staff, shifts, timelogs, billing)
Seeded via `pnpm --filter api seed:demo-data` (not run automatically — no demo data exists until you run it). Wipe-and-reseed: rerunning it deletes and recreates everything under the three demo company slugs below, so it's safe to run repeatedly.

Creates 3 companies (`demo-harbor-grill` / PRO+ACTIVE, `demo-north-star-cafe` / FREE+TRIALING, `demo-lighthouse-diner` / ENTERPRISE+SUSPENDED+PAST_DUE) spanning both payment providers, with restaurants, staff, shifts (past/upcoming/draft), timelogs covering completed/auto-deduct/abandoned/currently-clocked-in scenarios, devices, enrollment codes, payroll policies, feature flag overrides, invites (pending/consumed/expired), invoices, billing events, and audit logs.

| Field | Value |
|---|---|
| Owner/manager email pattern | `demo-owner-<company-slug>@example.com`, `demo-manager-<n>-<company-slug>@example.com` |
| Password (all seeded users) | `DemoPass123!` |
| Kiosk PIN (first staff member of each restaurant) | `1234` |

## Regenerating these from scratch

```bash
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/shift_tracker"
export PRISMA_DIRECT_URL="postgresql://postgres:postgres@localhost:5432/shift_tracker"

# Platform admin
pnpm --filter api seed:platform-admin --email=platform-admin@shift-tracker.local --password='PlatformAdmin@123'
pnpm --filter api seed:features

# Company owner (real signup, not a seed script)
curl -X POST http://localhost:3000/auth/signup -H 'Content-Type: application/json' \
  --data-raw '{"email":"owner@shift-tracker.local","password":"OwnerPass@123","companyName":"Acme Demo Co"}'
# -> use the returned accessToken as a Bearer token for the two calls below

curl -X POST http://localhost:3000/restaurants -H "Authorization: Bearer <accessToken>" -H 'Content-Type: application/json' \
  --data-raw '{"name":"Main Location","address":"123 Main St","timezone":"America/New_York"}'

curl -X POST http://localhost:3000/restaurants/<restaurantId>/staff -H "Authorization: Bearer <accessToken>" -H 'Content-Type: application/json' \
  --data-raw '{"name":"Jane Kiosk","pin":"1234"}'

# Bulk demo/test dataset (companies, restaurants, staff, shifts, timelogs, billing) — safe to rerun
pnpm --filter api seed:demo-data
```

Note: the Owner account's email is not verified (`emailVerifiedAt: null`) — signup/login do not currently block on this, but some flows may expect a verified email. Verification emails go through the console adapter in dev (check the API log for the link) rather than a real inbox.
