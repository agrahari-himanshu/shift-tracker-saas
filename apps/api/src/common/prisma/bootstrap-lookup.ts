import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { runBootstrapBypass } from '../tenant/tenant-context';

/**
 * Shared helper for the three "discover my own tenant" bootstrap lookups (TDD §4.2's
 * 2026-09-08 "SUPERSEDES" revision note): `Invite.tokenHash` (`CompaniesService.acceptInvite`),
 * `DeviceEnrollmentCode.code` (`DevicesService.redeemEnrollmentCode`), and `Device.id`
 * (`DevicesService.verifyDeviceToken`/`mintDeviceToken`). Each of these unauthenticated-by-
 * design endpoints needs to resolve `companyId` from a row on an RLS-protected,
 * tenant-scoped table *before* any `companyId` exists to establish the ordinary tenant
 * context.
 *
 * Per the corrected decision, this is a plain ORM read — never `$queryRaw`; raw SQL is NOT an
 * RLS bypass from the non-`BYPASSRLS` `shift_tracker_app` role, so a raw read is subject to
 * the identical Postgres policy as the ORM call it would have been routing around — preceded
 * by a `set_config(...)` step (the parameterized equivalent of `SET LOCAL`, batched into the
 * same transaction so it's visible to the read) that admits exactly the one matching row under
 * a narrowly-scoped second PERMISSIVE FOR SELECT policy on that table
 * (`invite_bootstrap_lookup` / `enrollment_bootstrap_lookup` / `device_bootstrap_lookup`).
 *
 * The ORM read is also wrapped in `runBootstrapBypass()` so the app-layer
 * `tenantScopingMiddleware` (TDD §4.1) — a distinct, JS-only fail-closed guard, evaluated
 * before any SQL reaches Postgres, that would otherwise throw on any tenant-scoped model
 * query with no `companyId` in context — steps aside for this one query only. Row visibility
 * is still governed exclusively by the Postgres RLS bootstrap policy, never by this bypass:
 * skipping the JS middleware only means "don't inject a companyId filter / don't throw
 * pre-emptively," not "grant access." Callers must pass a `sessionVar` matching an existing
 * bootstrap RLS policy exactly, and a `buildQuery` that filters by the same column the policy
 * checks.
 */
export async function bootstrapLookup<T>(
  prisma: PrismaService,
  sessionVar: string,
  sessionValue: string,
  buildQuery: () => Prisma.PrismaPromise<T>,
): Promise<T> {
  return runBootstrapBypass(async () => {
    const [, result] = await prisma.$transaction([
      prisma.$executeRaw`SELECT set_config(${sessionVar}, ${sessionValue}, true)`,
      buildQuery(),
    ]);
    return result;
  });
}
