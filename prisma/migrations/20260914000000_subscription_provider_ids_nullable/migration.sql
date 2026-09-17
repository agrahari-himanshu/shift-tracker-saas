-- Product-owner decision 2026-09-14 (BILLING_FDD §4/§7 revision notes, TDD §7.4 revision note):
-- neither signup branch (FREE or a requestedPlanKey-driven TRIALING) makes a real provider API
-- call, so `Subscription.providerCustomerId`/`providerSubscriptionId` have no real value to
-- store at creation time. A placeholder in a NOT NULL field would violate "one real value per
-- record, never hidden" (FDD §1/§6). These become nullable and are populated for real only once
-- `PaymentProviderAdapter.createCustomer` actually runs / a `SUBSCRIPTION_CREATED` webhook
-- confirms a real provider-side subscription exists.
--
-- NOTE for whoever next runs `prisma migrate dev`/`db push` against this model: `Subscription`
-- already carries a hand-edited partial unique index
-- (`uniq_one_active_subscription_per_company`, see migration
-- `20260909000000_add_billing_b0_schema`) that Prisma's schema DSL cannot express and will not
-- regenerate correctly — this migration only relaxes two column constraints and does not touch
-- that index, but any future schema change to this model must re-verify that index survives.
ALTER TABLE "Subscription" ALTER COLUMN "providerCustomerId" DROP NOT NULL;
ALTER TABLE "Subscription" ALTER COLUMN "providerSubscriptionId" DROP NOT NULL;
