import { PrismaClient } from '@prisma/client';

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
}
