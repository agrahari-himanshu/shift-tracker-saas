-- BILLING_FDD §5 (Phase B1) — per-company provider selection. Default STRIPE preserves current
-- behavior for every existing row (and Phase B0's single-provider signups) with no backfill
-- needed. This is a plain additive column; unlike the `Subscription`/`DeviceEnrollmentCode`
-- hand-edited partial-unique-index migrations elsewhere in this project, no raw-SQL constraint
-- beyond what `prisma migrate dev` would generate is required here.
ALTER TABLE "Company" ADD COLUMN "paymentProvider" "PaymentProvider" NOT NULL DEFAULT 'STRIPE';
