# Shift Tracker SaaS — Infrastructure & Deployment Design Document

Status: Draft v1 (pending review)
Relationship to core FDD: resolves the "deployment target" open item left in `FEATURE_DESIGN.md` §14. Lighter-weight than the two feature FDDs — this is an infrastructure/ops decision record, not a product feature design.

## 1. Purpose

The core FDD assumed Docker images per app but deliberately left the hosting target undecided. This document makes that decision concrete: **AWS**, containerized where a container makes sense, static hosting where it doesn't.

*Revision note (2026-09-17): a minimal-cost tier was stood up ahead of the design below, specifically because there are no production users yet. It substitutes for §2–§4's compute/data/networking and for §7's per-environment design: one EC2 instance runs Postgres + Redis + the api container via `docker-compose.prod.yml` (no ECS Fargate, no ALB, no RDS, no ElastiCache, no NAT gateway, single environment only); the three frontends are served from S3 static website hosting (no CloudFront yet); SES send permissions are provisioned but domain verification is deferred until a sending domain is chosen; secrets live in a plain `.env` file on the instance rather than Secrets Manager; CI/CD deploy automation (§6) is not implemented — deploys are manual via `scripts/deploy-api.sh`/`scripts/deploy-frontends.sh`. All of it is provisioned via CloudFormation (`infra/cloudformation/`, see its `README.md`), not console click-ops. This is a temporary substitution, not a change to the target below — move to the documented design once real traffic/revenue justifies the cost.*

## 2. Compute

- **`apps/api` (NestJS)** — ECS Fargate, behind an Application Load Balancer. No server management; task count scales independently of the frontends.
- **`apps/web-kiosk`, `apps/web-admin`, `apps/web-platform`** — these are static React SPA builds, not long-running processes, so they do **not** run as Fargate services. Each is built to static assets and served via **S3 + CloudFront** — cheaper, simpler, and scales trivially compared to running a container just to serve static files.

## 3. Data

- **PostgreSQL** — RDS, Multi-AZ in production (single-AZ acceptable for dev/staging). Automated daily snapshots, 7-day retention for v1, point-in-time recovery enabled.
- **Redis** — ElastiCache, single primary + replica for v1 (cluster mode not needed at this scale). Redis in this system is cache/queue/pub-sub only (§8.3 of the core FDD) — nothing durable lives only in Redis (BullMQ jobs are re-enqueueable; pub/sub is inherently ephemeral), so it carries **no backup requirement**, unlike RDS.

## 4. Networking

Standard two-tier VPC: public subnets hold the ALB and NAT gateways; private subnets hold Fargate tasks, RDS, and ElastiCache. Nothing in the data tier is internet-reachable.

## 5. Secrets

AWS Secrets Manager for DB credentials, JWT signing keys, payment-provider API keys (Stripe/Razorpay, per `BILLING_FDD.md` §11), and `GEMINI_API_KEY` (the Gemini credential backing `TDD/TECHNICAL_DESIGN.md` §11's AI schedule generation pipeline) — injected into Fargate tasks at runtime, never committed to the repo or baked into images.

*Revision note (product-owner, 2026-09-08): `schedules-ai` added `GEMINI_API_KEY`/`GEMINI_SCHEDULE_MODEL` to `.env.example` without a corresponding entry here. `GEMINI_API_KEY` is a real third-party credential — same category as the Stripe/Razorpay keys already listed — and belongs in Secrets Manager. `GEMINI_SCHEDULE_MODEL` is a model-name string (e.g. `gemini-1.5-flash`), not a secret; it carries no confidentiality requirement and doesn't belong in Secrets Manager alongside actual credentials — it's a plain environment variable set directly in the Fargate task definition, the same way `NODE_ENV`/`LOG_LEVEL` (§14 of the TDD) are handled outside Secrets Manager.*

## 6. CI/CD

GitHub Actions, gated by Turborepo's affected-graph so an unaffected app doesn't get rebuilt/redeployed on every PR:
- `apps/api` — build/test → Docker image → push to ECR → rolling deploy to ECS.
- `apps/web-*` — build/test → static build → sync to S3 → CloudFront invalidation.

## 7. Environments

**Separate RDS instances and VPCs per environment (dev/staging/production)** — not just separate schemas. This isn't just conventional hygiene here: it directly reinforces the core FDD's tenant-isolation principle (§4.3) — staging must never be able to read or write production tenant data, for the same reason Company A must never read Company B's data.

## 8. Observability

*Revision note (2026-09-18): supersedes the CloudWatch-Logs-for-logs decision below and reverses `TDD/TECHNICAL_DESIGN.md` §14's Loki rejection. That rejection had two grounds: (1) it contradicted this section's CloudWatch commitment, and (2) "daemonset" doesn't map to the ECS Fargate target in §2 — no nodes to run one on. Ground (2) no longer describes what's actually deployed: §1's own 2026-09-17 revision note establishes that the real current target is a single EC2 instance running `docker-compose.prod.yml`, not ECS Fargate. Against that target, Grafana/Loki/Tempo aren't a Kubernetes concept being forced onto a container platform — they're three more containers in a compose file that already runs containers. Ground (1) is resolved by this revision directly superseding the CloudWatch-for-logs line. Decision: self-hosted Grafana + Loki + Tempo via docker-compose on the current EC2 target.*

- **Logs:** Grafana **Loki**, fed by **Promtail** shipping the existing Pino JSON stdout from the `api` container (`TDD/TECHNICAL_DESIGN.md` §14) — no change to the app's logging code, only to where the bytes end up. Supersedes CloudWatch Logs for log storage/query.
- **Traces:** Grafana **Tempo**, fed by an OpenTelemetry SDK added to `apps/api`, exporting spans via OTLP. Pino log lines gain `traceId`/`spanId` fields (sourced from the active OTel span, not manually set) so a log line and a trace can be correlated inside Grafana. This is the resolution of §12's previously-open "APM/tracing vendor choice" item.
- **Grafana** is the single query/visualization surface over both (LogQL against Loki, trace search/service graph against Tempo) — self-hosted, same docker-compose, same EC2 host.
- **Metrics remain deferred.** Nothing here adds Prometheus/Mimir or any metrics backend — only basic host/container-level signals (already available via `docker stats`/CloudWatch agent if enabled) exist for v1. Same YAGNI framing as before: add a metrics backend only when a concrete need for one is in front of us.

### 8.1 Physical data flow

- App (`apps/api`) writes structured JSON to stdout (unchanged) → **Promtail** (running as a sibling container in the same compose file) tails the container's log output and pushes it to **Loki**.
- App exports trace spans via **OTLP** directly to **Tempo**'s OTLP receiver — no separate shipper needed for traces, unlike logs.
- **Grafana** is configured with both as datasources; log↔trace correlation in the UI is via the `traceId`/`spanId` fields Promtail/Loki index off the log lines.
- All four processes (Grafana, Loki, Tempo, Promtail) run as additional services in the same `docker-compose.prod.yml` already running Postgres/Redis/api on the EC2 host (§1's revision note) — no new hosts, no Kubernetes.

**Revisit trigger:** this is a decision scoped to the current EC2-single-host reality, not a permanent architecture. If/when the ECS Fargate/ALB/RDS/ElastiCache target in §2 is ever actually built, revisit whether self-hosting Grafana/Loki/Tempo still makes sense on that target (a managed alternative, e.g. AWS-native tracing, or a hosted Grafana Cloud tier, may be worth re-costing at that point) versus keeping it — not a foregone reversal either way, just a checkpoint tied to §1's own "move to the documented design once real traffic/revenue justifies the cost" trigger.

## 9. Local Development

Unchanged from the core FDD — `docker-compose.yml` (Postgres + Redis + Adminer) for local dev. Local development never touches AWS; this document only concerns deployed environments.

## 10. Scaling

- ECS Fargate service auto-scaling on CPU/memory and ALB request-count target tracking.
- RDS scales vertically for v1; a read replica is **not** built now — flagged as something to add only if read load actually demands it (§12), not preemptively.

## 11. Email Delivery (resolves gap flagged in review)

Nothing previously provisioned the transactional email that `TDD/TECHNICAL_DESIGN.md` §6.6 depends on (email verification, password reset, invite emails) — a real gap, since the core FDD's Phase 1 ships on day one against these flows.

- **AWS SES**, same region as the rest of the stack (§2–§4) — no second vendor relationship, and IAM-role-based sending from Fargate tasks needs no API key in Secrets Manager (§5).
- **Domain authentication:** SPF, DKIM (SES's own DKIM signing, not a third-party key), and DMARC records provisioned for the sending subdomain (e.g. `mail.<product-domain>`) as part of Phase 0/1 infra setup — required before the first verification email reliably reaches an inbox, not an afterthought.
- **Bounce/complaint routing:** an SNS topic subscribed to SES bounce/complaint notifications, consumed by the `notifications` BullMQ processor (`TDD/TECHNICAL_DESIGN.md` §6.6) — no new compute, reuses the existing BullMQ/Redis infra already provisioned for AI scheduling and billing webhooks.
- **Sending limits/reputation:** SES starts new accounts in the sandbox (recipient allow-list only) — production access must be requested before Phase 1 can email real signups, tracked here so it isn't discovered as a launch-blocking surprise.

## 12. Open Items

- Multi-region / disaster-recovery beyond single-region Multi-AZ — not designed now.
- Read-replica trigger threshold for RDS, once real read-load data exists to set it against.
- **Loki/Tempo retention window and disk budget on the EC2 host.** Decided 2026-09-18, same revision as §8: start with **7-day log retention** (Loki `limits_config.retention_period`) and **72h trace retention** (Tempo `compactor.compaction.block_retention`). Cheap defaults, not a hard commitment — both are single config values, easy to widen later if a real need (e.g. an incident post-mortem needing older data) shows up. Not left open because a reasonable starting point exists; revisit only if disk pressure or an actual retention need arises.
- **Grafana production authentication/network exposure.** Decided 2026-09-18: the default `admin/admin` credential on an internet-facing port is **not acceptable** even for this low-stakes, no-production-users stage — it's a trivially discoverable open door to logs/traces that may contain request metadata. Minimum bar for this round: a strong generated password supplied via env var (`GF_SECURITY_ADMIN_PASSWORD`) at container start, not committed to the repo (same `.env`-on-instance handling as other secrets per §5's current interim state). Full lockdown (VPN- or SSH-tunnel-only access, no public port at all) is **not** required to unblock this work and stays open below as a follow-up — the env-var password is judged sufficient given the same "no real traffic yet" reasoning already applied to the rest of the EC2 interim tier (§1).
  - Follow-up (still open): VPN/SSH-tunnel-only network lockdown for the Grafana port, before real customer data is flowing through the logs/traces it exposes.
- **Promtail's maintenance-only status.** Promtail is accepted as the log shipper for this round despite being in maintenance mode with Grafana Labs steering users toward **Grafana Alloy** as its eventual replacement. This is a known, accepted future migration, not a blocker — Promtail still receives security/bug fixes and the migration path (swapping the shipper container, not the Loki/Grafana side) is low-risk to defer. Revisit if Promtail reaches actual end-of-life or a bug requires it.
- **BullMQ worker process split.** `TDD/TECHNICAL_DESIGN.md` §16 runs the worker in-process with the HTTP server in dev and flags a production split (separate ECS Fargate service/task, so a slow Gemini call can't starve HTTP request-handling capacity) as not yet decided here. Decide before Phase 5 (AI scheduling) carries real traffic.
- **India data residency (DPDP Act).** `BILLING_FDD.md` explicitly targets Razorpay to serve India-based companies, but this document's single-region AWS assumption (§2–§4) has no data-residency differentiation by customer region. Razorpay as a payment provider does not by itself address where the underlying application/tenant data physically resides. Revisit before actively selling into India — likely a second AWS region (e.g. `ap-south-1`) with per-company region assignment at signup, not designed here.

*Resolved items (Phase 1):*
- **Postgres app role (non-superuser, RLS enforcement).** TDD §4.2's requirement that the app's database role must not be a superuser is prescriptive, not speculative. Decision made 2026-09-07: implement immediately as Phase 1 closeout before Phase 2 begins. Migration required: create non-superuser app role, grant explicit table permissions, update `docker-compose.yml` to use the new role, secure the password via `.env.local` (dev) or Secrets Manager (production), verify via `tenant-isolation.e2e-spec.ts` that the connected role lacks BYPASSRLS. This completes the defense-in-depth RLS layer while application-layer tenant scoping is proven.
