import { PrismaClient } from '@prisma/client';

/**
 * Mirrors `apps/api/src/feature-flags/seed-features.ts` (US-4.1 feature catalog). `TRUNCATE
 * ... CASCADE` on `Feature` below wipes every `CompanyFeatureFlag` row that points at it via
 * `CompanyFeatureFlag_featureKey_fkey`, so any e2e spec that creates a `CompanyFeatureFlag`
 * referencing one of these keys after a reset needs the catalog re-seeded first — see
 * resolves-review-finding for the FK-violation this was fixing.
 */
const FEATURES: Array<{ key: string; description: string }> = [
  { key: 'AI_SCHEDULING', description: 'AI-assisted schedule generation (FDD §8.5)' },
  { key: 'DEVICE_AUTH_TOKENS', description: 'Kiosk device enrollment & long-lived device tokens (FDD §7.3)' },
  { key: 'PAYROLL_ADJUSTMENTS', description: 'Configurable payroll rounding/grace/auto-deduct rules (FDD §6)' },
];

const TABLES = [
  'AuditLog',
  'CompanyFeatureFlag',
  'Invite',
  'RestaurantManager',
  'PayrollAdjustmentPolicy',
  'DeviceEnrollmentCode',
  'TimeLog',
  'Device',
  'Shift',
  'Staff',
  'Restaurant',
  'CompanyMembership',
  'Company',
  'EmailVerificationToken',
  'PasswordResetToken',
  'RefreshToken',
  'EmailSuppression',
  'User',
  'Feature',
];

/** Truncates every app table between tests — real Postgres, never mocked (FDD §11). */
export async function resetDb(prisma: PrismaClient): Promise<void> {
  const quoted = TABLES.map((t) => `"${t}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} CASCADE;`);

  // `Feature` is truncated above (it's in TABLES, and CASCADE also clears any dangling
  // `CompanyFeatureFlag` rows) — re-seed the catalog immediately so every spec that resets the
  // DB gets a consistent baseline, matching seed-features.ts, without every spec having to
  // re-upsert it itself.
  for (const feature of FEATURES) {
    await prisma.feature.upsert({
      where: { key: feature.key },
      create: { key: feature.key, description: feature.description, defaultEnabled: false },
      update: { description: feature.description, defaultEnabled: false },
    });
  }
}
