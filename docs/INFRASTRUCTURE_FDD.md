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

- Structured JSON logs → CloudWatch Logs.
- Metrics via CloudWatch (ECS/RDS/ElastiCache built-in service metrics) for v1.
- Distributed tracing/APM is **explicitly deferred** — not designed now. Add a vendor (e.g. an OpenTelemetry-compatible APM) if/when an actual performance problem needs it; building tracing infrastructure speculatively isn't justified yet.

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
- APM/tracing vendor choice, once distributed tracing is actually needed (§8).
- Read-replica trigger threshold for RDS, once real read-load data exists to set it against.
- **BullMQ worker process split.** `TDD/TECHNICAL_DESIGN.md` §16 runs the worker in-process with the HTTP server in dev and flags a production split (separate ECS Fargate service/task, so a slow Gemini call can't starve HTTP request-handling capacity) as not yet decided here. Decide before Phase 5 (AI scheduling) carries real traffic.

  *Revision note (2026-09-24): decided — in-process in dev (unchanged default), a separate worker process in production. Application-level plumbing is shipped (see `TDD/TECHNICAL_DESIGN.md` §16's matching revision note): a `WORKER_MODE` env var (`web` | `worker` | `all`, default `all`) gates BullMQ `Worker` construction in `BaseQueueService`, a new `apps/api/src/worker.main.ts` entrypoint boots the same `AppModule` as an HTTP-less Nest application context, and `apps/api/Dockerfile` documents (but does not yet template) running the same image as either process via a command override. What remains open here, and is explicitly deferred rather than built as part of this decision: the actual production ECS compute template for a second Fargate service/task definition running `worker.main.js` with `WORKER_MODE=worker` — this document's §2's Fargate-per-service model already anticipates it, but the concrete task definition/service is future work.*
- **India data residency (DPDP Act).** `BILLING_FDD.md` explicitly targets Razorpay to serve India-based companies, but this document's single-region AWS assumption (§2–§4) has no data-residency differentiation by customer region. Razorpay as a payment provider does not by itself address where the underlying application/tenant data physically resides. Revisit before actively selling into India — likely a second AWS region (e.g. `ap-south-1`) with per-company region assignment at signup, not designed here.

*Resolved items (Phase 1):*
- **Postgres app role (non-superuser, RLS enforcement).** TDD §4.2's requirement that the app's database role must not be a superuser is prescriptive, not speculative. Decision made 2026-09-07: implement immediately as Phase 1 closeout before Phase 2 begins. Migration required: create non-superuser app role, grant explicit table permissions, update `docker-compose.yml` to use the new role, secure the password via `.env.local` (dev) or Secrets Manager (production), verify via `tenant-isolation.e2e-spec.ts` that the connected role lacks BYPASSRLS. This completes the defense-in-depth RLS layer while application-layer tenant scoping is proven.
