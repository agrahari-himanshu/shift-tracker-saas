/**
 * US-4.1 — seeds the Feature catalog. `defaultEnabled=false` for all — nothing in Phase 1
 * gates behavior on these yet, but the catalog must exist for Phase 3+ (`AI_SCHEDULING`,
 * `DEVICE_AUTH_TOKENS`) and Phase 5+ (`PAYROLL_ADJUSTMENTS`) to depend on.
 */
import { PrismaClient } from '@prisma/client';

const FEATURES: Array<{ key: string; description: string }> = [
  { key: 'AI_SCHEDULING', description: 'AI-assisted schedule generation (FDD §8.5)' },
  { key: 'DEVICE_AUTH_TOKENS', description: 'Kiosk device enrollment & long-lived device tokens (FDD §7.3)' },
  { key: 'PAYROLL_ADJUSTMENTS', description: 'Configurable payroll rounding/grace/auto-deduct rules (FDD §6)' },
];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const feature of FEATURES) {
      await prisma.feature.upsert({
        where: { key: feature.key },
        create: { key: feature.key, description: feature.description, defaultEnabled: false },
        update: { description: feature.description },
      });
    }
    console.log(`Seeded ${FEATURES.length} feature catalog rows.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
