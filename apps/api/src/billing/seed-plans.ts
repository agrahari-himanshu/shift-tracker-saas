/**
 * BILLING_FDD §3 — seeds the `Plan` catalog. `FREE` is always a real, non-deletable row (§3) —
 * it's the fallback every lapsed/canceled company resolves to (§8), not a special-cased null
 * state. `FREE.trialDays = 0` is load-bearing, not incidental: TDD §7.4's signup branch resolves
 * `trialDays > 0` to `TRIALING` and `trialDays = 0` to `ACTIVE` — so a mis-seeded nonzero
 * `trialDays` on FREE would make every plain signup incorrectly claim a trial that's already
 * over. `PRO`/`ENTERPRISE` default to a 14-day trial (§3's "default 14 for paid tiers").
 *
 * Mirrors `seed-features.ts`'s upsert-by-key shape exactly (same script pattern, registered the
 * same way in `package.json`).
 */
import { PrismaClient } from '@prisma/client';

const PLANS: Array<{
  key: 'FREE' | 'PRO' | 'ENTERPRISE';
  name: string;
  priceAmount: string;
  currency: string;
  billingInterval: 'MONTHLY' | 'YEARLY';
  trialDays: number;
  maxRestaurants: number | null;
  maxStaffPerRestaurant: number | null;
  // BILLING_FDD §14 (2026-09-24, product decision C6) — null = no plan-tiered AI-generation cap.
  aiGenerationsPerMonth: number | null;
  featureKeys: string[];
}> = [
  {
    key: 'FREE',
    name: 'Free',
    priceAmount: '0.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 0,
    maxRestaurants: 1,
    maxStaffPerRestaurant: 10,
    aiGenerationsPerMonth: 10,
    featureKeys: [],
  },
  {
    key: 'PRO',
    name: 'Pro',
    priceAmount: '49.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 14,
    maxRestaurants: 10,
    maxStaffPerRestaurant: 100,
    aiGenerationsPerMonth: 200,
    featureKeys: ['AI_SCHEDULING', 'DEVICE_AUTH_TOKENS', 'PAYROLL_ADJUSTMENTS'],
  },
  {
    key: 'ENTERPRISE',
    name: 'Enterprise',
    priceAmount: '199.00',
    currency: 'USD',
    billingInterval: 'MONTHLY',
    trialDays: 14,
    maxRestaurants: null,
    maxStaffPerRestaurant: null,
    aiGenerationsPerMonth: null,
    featureKeys: ['AI_SCHEDULING', 'DEVICE_AUTH_TOKENS', 'PAYROLL_ADJUSTMENTS'],
  },
];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const plan of PLANS) {
      await prisma.plan.upsert({
        where: { key: plan.key },
        create: { ...plan },
        // `trialDays`/`featureKeys`/limits are re-synced on every seed run (dev convenience);
        // `priceAmount`/`currency`/`billingInterval` too, since this is a platform-defined
        // catalog, not per-company data a re-run could clobber.
        update: {
          name: plan.name,
          priceAmount: plan.priceAmount,
          currency: plan.currency,
          billingInterval: plan.billingInterval,
          trialDays: plan.trialDays,
          maxRestaurants: plan.maxRestaurants,
          maxStaffPerRestaurant: plan.maxStaffPerRestaurant,
          aiGenerationsPerMonth: plan.aiGenerationsPerMonth,
          featureKeys: plan.featureKeys,
        },
      });
    }
    console.log(`Seeded ${PLANS.length} plan catalog rows.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
