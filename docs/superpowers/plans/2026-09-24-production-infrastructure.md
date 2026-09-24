# Plan: Production Infrastructure (Single Prod Environment)

*2026-09-24*

## Context

`docs/INFRASTRUCTURE_FDD.md` describes a target AWS architecture (ECS Fargate, RDS Multi-AZ, ElastiCache, ALB, CloudFront, Secrets Manager, per-environment VPCs, CI/CD, CloudWatch observability), but a 2026-09-17 revision note stood up a temporary minimal-cost substitute instead (single EC2 running Postgres+Redis+api via `docker-compose.prod.yml`, S3 website hosting with no CloudFront, plain `.env` secrets, manual deploy scripts) because there are no production users yet.

This plan migrates to the documented target for **one production environment only**, built as reusable parameterized CloudFormation so dev/staging stacks can be stood up later from the same templates without rework. The existing minimal-cost templates in `infra/cloudformation/` (`01-network.yaml` … `04-ses.yaml`) are left in place as the "cheap tier" — new templates use a `prod-` prefix so the two tiers don't collide.

**Deferred by explicit decision (not built here):** multi-region/DR, APM/tracing vendor choice, RDS read replica, India `ap-south-1` residency, PagerDuty integration, and dev/staging stacks. Each stays recorded as an open item in `INFRASTRUCTURE_FDD.md` §12.

## Current state (baseline)

- **Compute:** single `t3.micro` EC2, api container on port 3000 exposed directly (no ALB), via `docker-compose.prod.yml`.
- **Networking:** one VPC, one public subnet only, security group opens 22/80/443/3000. No private subnets, no NAT.
- **Data:** Postgres + Redis run as containers on the same EC2 instance/EBS volume.
- **Secrets:** two plain `.env` files on the box (`chmod 600`, uncommitted) — repo-root (compose interpolation) and `apps/api/.env` (app secrets), loaded by NestJS `ConfigModule`.
- **Static hosting:** three public-read S3 website buckets, no CloudFront.
- **Email:** SES send IAM permissions + DKIM template exist but undeployed (no domain chosen); `NOTIFICATIONS_ADAPTER` defaults to `console`.
- **CI/CD:** `.github/workflows/ci.yml` does build/lint/typecheck/test only — no deploy automation. Deploys are manual via `scripts/deploy-api.sh` (rsync + `docker compose up -d --build`) and `scripts/deploy-frontends.sh` (`pnpm build` + `aws s3 sync`).
- **Known naming mismatch:** code reads `NOTIFICATIONS_ADAPTER`/`EMAIL_FROM`; `.env.example` files reference `EMAIL_PROVIDER`/`SES_FROM_EMAIL`. Fix during the SES step.

## Build order

Each step is a CloudFormation template plus its wiring; deploy in sequence since later steps depend on earlier exports (VPC id, subnet ids, security groups).

### 1. Networking — `infra/cloudformation/prod-10-network.yaml`
Two-tier VPC: 2 public subnets (ALB + NAT gateway) and 2 private subnets (Fargate/RDS/ElastiCache) across 2 AZs. IGW, NAT gateway, route tables. Security groups: ALB (80/443 from internet), api-tasks (from ALB only), worker-tasks (no ingress), RDS (from api/worker SGs only), ElastiCache (from api/worker SGs only). Data tier has no route to the internet.

### 2. Secrets — `infra/cloudformation/prod-15-secrets.yaml`
Secrets Manager entries for: DB credentials, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DEVICE_JWT_SECRET`, `GEMINI_API_KEY`, `STRIPE_SECRET_KEY`, `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`. Per the FDD §5 revision note, `GEMINI_SCHEDULE_MODEL`, `NODE_ENV`, `LOG_LEVEL`, `AWS_REGION` remain plain (non-secret) task-definition env vars. No application code change — Fargate injects these as env vars at container start via task-def `secrets:`/`ValueFrom`, so the existing `ConfigModule`/`env("DATABASE_URL")` reads work unmodified.

### 3. Data: RDS — `infra/cloudformation/prod-20-rds.yaml`
PostgreSQL, Multi-AZ, in private subnets. Daily automated snapshots, 7-day retention, point-in-time recovery enabled. After provisioning: repoint `DATABASE_URL`/`PRISMA_DIRECT_URL` secrets to the RDS endpoint, and run `docker/init-app-role.sh`'s `shift_tracker_app` non-superuser role creation once against RDS directly (RDS has no compose init-script hook, so this needs a one-off admin `psql` run or a bootstrap Lambda/run-task).

### 4. Data: ElastiCache — `infra/cloudformation/prod-25-elasticache.yaml`
Redis primary + replica (no cluster mode), private subnets. No backup requirement (cache/queue/pub-sub only, no durability need). Repoint the `REDIS_URL` secret to the ElastiCache endpoint.

### 5. Compute — `infra/cloudformation/prod-30-compute.yaml`
ECR repository for the api image. ECS cluster with **two Fargate services** built off the same image, differentiated by the `WORKER_MODE` env var from the deferred-tech-decisions plan (A2):
- `api` service — `WORKER_MODE=web`, behind the ALB, TLS via an ACM certificate, auto-scaling on CPU/mem + ALB request-count target tracking.
- `worker` service — `WORKER_MODE=worker`, no ingress, scales independently so a slow Gemini call never starves HTTP capacity.

A one-shot `prisma migrate deploy` runs as an ECS run-task in the deploy pipeline (step 8), replacing the manual README step.

### 6. Static hosting — `infra/cloudformation/prod-40-cloudfront.yaml`
Three CloudFront distributions in front of the existing S3 buckets, using Origin Access Control so the buckets are no longer public-read (S3 reachable only via CloudFront). SPA-style error/rewrite behavior (404 → `index.html`), a cache policy tuned for static assets.

### 7. Email — deploy existing `04-ses.yaml` + new `infra/cloudformation/prod-45-ses-bounce.yaml`
Choose the sending domain, deploy the existing SES domain-identity/DKIM template, add SPF and DMARC DNS records, request SES production access (exit sandbox). Add an SNS bounce/complaint topic consumed by the `notifications` BullMQ processor. Fix the `.env.example` naming mismatch (`EMAIL_PROVIDER`/`SES_FROM_EMAIL` → `NOTIFICATIONS_ADAPTER`/`EMAIL_FROM`) so the docs match the code.

### 8. CI/CD — `.github/workflows/deploy.yml`
Extends the existing affected-graph-gated `ci.yml` pattern with two deploy jobs:
- **api:** build → test → Docker build → ECR push → ECS rolling deploy (both `api` and `worker` services) → `prisma migrate deploy` run-task.
- **web-\*:** build → S3 sync → CloudFront invalidation.

Port the existing logic from `scripts/deploy-api.sh` / `scripts/deploy-frontends.sh` rather than rewriting from scratch.

### 9. Observability — `infra/cloudformation/prod-50-observability.yaml`
CloudWatch Logs groups (with a retention policy) as the ECS log driver for both services. Alarms: Fargate CPU/mem utilization, RDS storage/connection count, ALB 5xx rate. A CloudWatch dashboard summarizing service health. The app already emits structured JSON logs via `@shift-tracker/logging`, so no application change is needed beyond pointing the log driver at CloudWatch.

## Verification

Deploy the stacks in order into a clean AWS account/region and confirm:
1. The api is reachable only via ALB HTTPS — port 3000 is not internet-exposed.
2. RDS and ElastiCache are unreachable from the internet (only from api/worker security groups).
3. `prisma migrate deploy` run-task completes successfully against RDS.
4. A signup triggers a real SES-delivered email (once out of sandbox).
5. The `worker` service processes a queued AI-schedule job while the `api` service stays responsive to HTTP traffic under load.
6. Each frontend SPA loads via its CloudFront URL; direct S3 bucket access is denied.
7. A deliberately induced 5xx trips the ALB error-rate alarm.

## Notes

- This migrates the *deployment target*, not application code — the only code changes needed are the `WORKER_MODE` split (see the deferred-tech-decisions plan, item A2) and the SES env-var naming fix.
- Once real traffic/revenue justifies it, restate this migration for dev/staging by re-deploying the same `prod-*` templates under new parameter sets (per-env VPC + RDS, per `INFRASTRUCTURE_FDD.md` §7).
