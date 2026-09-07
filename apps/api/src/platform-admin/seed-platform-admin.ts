/**
 * US-3.1 — bootstraps the first Platform Admin account. Not an HTTP endpoint: there is no
 * self-serve path to platform-admin, ever. Idempotent — running twice for the same email
 * updates the existing row rather than duplicating it.
 *
 * Usage: pnpm --filter api seed:platform-admin --email=admin@example.com --password=secret123
 */
import 'reflect-metadata';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const PASSWORD_BCRYPT_COST = 12;

function parseArgs(argv: string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (const arg of argv) {
    const match = /^--([^=]+)=(.*)$/.exec(arg);
    if (match) args[match[1]] = match[2];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const email = args.email;
  const password = args.password;

  if (!email || !password) {
    console.error('Usage: seed:platform-admin --email=<email> --password=<password>');
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await bcrypt.hash(password, PASSWORD_BCRYPT_COST);
    const user = await prisma.user.upsert({
      where: { email },
      create: { email, passwordHash, isPlatformAdmin: true, emailVerifiedAt: new Date() },
      update: { isPlatformAdmin: true, passwordHash },
    });
    console.log(`Platform admin ready: ${user.email} (${user.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
