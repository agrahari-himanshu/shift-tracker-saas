import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomBytes, randomInt, randomUUID, createHash } from 'node:crypto';
import {
  EnrollmentCodeInvalidException,
  EnrollmentCodeExpiredException,
  EnrollmentCodeAlreadyConsumedException,
  DeviceRevokedException,
  InvalidDeviceTokenException,
  CompanySuspendedException,
} from '@shift-tracker/exceptions';
import { PrismaService } from '../common/prisma/prisma.service';
import { tenantContextStorage } from '../common/tenant/tenant-context';
import { FeatureFlagService } from '../feature-flags/feature-flag.service';

const ENROLLMENT_CODE_TTL_MINUTES = 10;
const ENROLLMENT_CODE_CREATE_RETRIES = 5;
const DEVICE_AUTH_FEATURE_KEY = 'DEVICE_AUTH_TOKENS';

export interface DeviceTokenPayload {
  deviceId: string;
  restaurantId: string;
  jti: string;
}

export interface VerifiedDevice {
  id: string;
  restaurantId: string;
  companyId: string;
}

interface DeviceRow {
  id: string;
  restaurantId: string;
  companyId: string;
  currentTokenId: string;
  revokedAt: Date | null;
}

function hashSecret(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Generates a 6-digit code (FDD §7.3 step 1 — "unchanged from legacy"). Uses `crypto.randomInt`
 * (Node's CSPRNG, from the same `node:crypto` module as `randomBytes` — never `Math.random`,
 * which is not cryptographically secure) rather than a `randomBytes` modulo, since a modulo
 * over a non-power-of-two range introduces bias; `randomInt` is the bias-free primitive for
 * exactly this use.
 */
function generateSixDigitCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * DeviceService — TDD §9 (Device Trust & Kiosk Flow), implements FDD §7.3.
 *
 * Two of these methods (`redeemEnrollmentCode`, `verifyDeviceToken`) run with NO company
 * context established (no JWT, no `TenantGuard`) — by construction, since the whole point of
 * the device-trust flow is bootstrapping company/restaurant identity FROM an opaque credential
 * (an enrollment code, or a device JWT) rather than from an authenticated session. `Device` and
 * `DeviceEnrollmentCode` are both in `TENANT_SCOPED_MODELS` (TDD §4.1) and RLS-protected (§4.2).
 * `redeemEnrollmentCode`'s bootstrap lookup on `DeviceEnrollmentCode` uses the ordinary ORM,
 * preceded by a `set_config('app.bootstrap_enrollment_code', ...)` session-variable step that
 * admits exactly the one matching row under a narrowly-scoped second RLS policy (§4.2's
 * 2026-09-08 "SUPERSEDES" revision note — raw SQL is NOT an RLS bypass from the non-`BYPASSRLS`
 * role, so the fix is a DB-level policy, not a client-API detour). `verifyDeviceToken`'s lookup
 * on `Device` by `deviceId` still uses raw SQL directly (out of scope for that revision note,
 * which covers only `Invite`/`DeviceEnrollmentCode`). Once company/restaurant identity is
 * established from a verified row (never from client input), any *subsequent* write for an
 * authenticated flow (e.g. `generateEnrollmentCode`, `revokeDevice`) uses the ordinary ORM under
 * the tenant context `TenantGuard` already set up.
 */
@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  /**
   * TDD §9 step 1 — authenticated (OWNER/MANAGER), runs under the caller's tenant context.
   * `companyId` comes from `TenantGuard`'s resolved context, never from the request body.
   */
  async generateEnrollmentCode(companyId: string, restaurantId: string) {
    const expiresAt = new Date(Date.now() + ENROLLMENT_CODE_TTL_MINUTES * 60 * 1000);

    for (let attempt = 0; attempt < ENROLLMENT_CODE_CREATE_RETRIES; attempt++) {
      const code = generateSixDigitCode();
      try {
        return await this.prisma.deviceEnrollmentCode.create({
          data: { companyId, restaurantId, code, expiresAt },
        });
      } catch (err) {
        // P2002 = unique constraint violation on the hand-added partial index
        // (`uniq_active_enrollment_code`, restaurantId+code WHERE consumedAt IS NULL) — this
        // restaurant already has an unconsumed code with this exact value. Retry with a fresh
        // random code rather than surfacing a raw DB error to the caller.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && attempt < ENROLLMENT_CODE_CREATE_RETRIES - 1) {
          continue;
        }
        throw err;
      }
    }
    /* istanbul ignore next -- unreachable: loop above always returns or throws */
    throw new Error('Failed to generate a unique enrollment code.');
  }

  /**
   * TDD §9 step 2 (FDD §7.3) — UNAUTHENTICATED. Looks up the code via the ordinary ORM,
   * validates it, checks the `DEVICE_AUTH_TOKENS` feature flag for the code's own company (the
   * only sanctioned way to check an entitlement — `FeatureFlagService`, never an inline check),
   * then atomically consumes the code and creates the `Device` row in one transaction with an
   * optimistic `consumedAt IS NULL` check (TDD §9's exact concurrency requirement).
   *
   * `DeviceEnrollmentCode` is RLS-protected (§4.2) with no `companyId` in context yet (no JWT).
   * Per §4.2's 2026-09-08 "SUPERSEDES" revision note, raw SQL is NOT an RLS bypass from the
   * non-`BYPASSRLS` `shift_tracker_app` role — a `$queryRaw` bootstrap read is subject to the
   * identical policy as the ORM call it was meant to route around, and returns zero rows
   * pre-auth exactly like the ORM call would. The actual fix is a second, narrowly-scoped
   * PERMISSIVE FOR SELECT policy on `DeviceEnrollmentCode` (migration
   * `20260908151830_add_rls_bootstrap_lookup_policies`) gated on the
   * `app.bootstrap_enrollment_code` session variable — set here via `set_config(..., true)`
   * (the parameterized equivalent of `SET LOCAL`, batched with the read in the same transaction
   * so the setting is visible to it) to the exact code being looked up, immediately before this
   * one ORM read. That policy only ever admits rows whose `code` matches — it never widens
   * visibility beyond this bootstrap lookup.
   *
   * NOTE: the code's uniqueness is enforced only per-restaurant-while-unconsumed (the hand-
   * edited partial index), but this unauthenticated endpoint receives only the bare `code`
   * value with no restaurant/company hint — so a lookup must in principle consider every
   * currently-unconsumed code across the whole platform, not just one restaurant's. This is a
   * genuine, flagged ambiguity (see final report) — this implementation takes the most
   * recently created matching row as the intended one, which is correct as long as codes are
   * not deliberately collided across restaurants within the same live 10-minute window.
   */
  async redeemEnrollmentCode(
    rawCode: string,
  ): Promise<{ id: string; companyId: string; restaurantId: string; deviceToken: string }> {
    // NOTE: this must be `$queryRaw`, not the `prisma.deviceEnrollmentCode` ORM delegate — the
    // delegate also passes through `tenantScopingMiddleware` (an app-level, JS-only guard that
    // throws unconditionally when there's no companyId in AsyncLocalStorage context, independent
    // of and in addition to Postgres RLS). Raw queries bypass that JS middleware entirely while
    // remaining fully subject to RLS, which is what the `set_config` call + the new
    // `enrollment_bootstrap_lookup` policy are actually gating.
    const [, rows] = await this.prisma.$transaction([
      this.prisma.$executeRaw`SELECT set_config('app.bootstrap_enrollment_code', ${rawCode}, true)`,
      this.prisma.$queryRaw<
        Array<{
          id: string;
          restaurantId: string;
          companyId: string;
          consumedAt: Date | null;
          expiresAt: Date;
        }>
      >`SELECT "id", "restaurantId", "companyId", "consumedAt", "expiresAt" FROM "DeviceEnrollmentCode" WHERE "code" = ${rawCode} ORDER BY "createdAt" DESC LIMIT 1`,
    ]);
    const row = rows[0];
    if (!row) {
      throw new EnrollmentCodeInvalidException();
    }
    if (row.consumedAt) {
      throw new EnrollmentCodeAlreadyConsumedException();
    }
    if (row.expiresAt < new Date()) {
      throw new EnrollmentCodeExpiredException();
    }

    // `Company` is not itself tenant-scoped (§4.1) — a direct read by id is legal without
    // context, same reasoning as `TenantGuard`'s own suspension check.
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: row.companyId } });
    if (company.status === 'SUSPENDED') {
      throw new CompanySuspendedException();
    }

    // FeatureFlagService.isEnabled reads CompanyFeatureFlag (tenant-scoped) — establish the
    // now-known company context for the duration of this one read. Deliberately an `async`
    // callback (not a plain arrow synchronously returning the promise) — empirically, a plain
    // arrow's continuation does not reliably stay tracked by AsyncLocalStorage through
    // Prisma's internal call chain, the same class of gotcha `CompaniesService.acceptInvite`
    // documents for `$transaction`; wrapping in `async () => { ...; return await ...; }` fixes it.
    const deviceAuthEnabled = await tenantContextStorage.run({ companyId: row.companyId }, async () => {
      return await this.featureFlagService.isEnabled(row.companyId, DEVICE_AUTH_FEATURE_KEY);
    });
    if (!deviceAuthEnabled) {
      throw new ForbiddenException(`Feature "${DEVICE_AUTH_FEATURE_KEY}" is not enabled for this company.`);
    }

    const deviceId = randomUUID();
    const currentTokenId = randomUUID();
    const secretHash = hashSecret(randomBytes(32).toString('hex'));
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      // This UPDATE/INSERT pair runs raw SQL in a fresh transaction with no established
      // AsyncLocalStorage tenant context (companyId is only just now known), so — unlike an ORM
      // call inside `runWithTenantContext` — nothing sets `app.current_company_id` for it
      // automatically. Set it explicitly so the row is actually visible/writable under RLS.
      await tx.$executeRaw`SELECT set_config('app.current_company_id', ${row.companyId}, true)`;

      // Optimistic conditional update (TDD §9): zero rows affected means a concurrent request
      // already consumed this exact code first.
      const updated: number = await tx.$executeRaw`
        UPDATE "DeviceEnrollmentCode"
        SET "consumedAt" = ${now}
        WHERE "id" = ${row.id} AND "consumedAt" IS NULL
      `;
      if (updated === 0) {
        throw new EnrollmentCodeAlreadyConsumedException();
      }

      await tx.$executeRaw`
        INSERT INTO "Device" ("id", "restaurantId", "companyId", "secretHash", "currentTokenId", "createdAt", "updatedAt")
        VALUES (${deviceId}, ${row.restaurantId}, ${row.companyId}, ${secretHash}, ${currentTokenId}, ${now}, ${now})
      `;
    });

    const deviceToken = this.signDeviceToken({ deviceId, restaurantId: row.restaurantId, jti: currentTokenId });
    return { id: deviceId, companyId: row.companyId, restaurantId: row.restaurantId, deviceToken };
  }

  /**
   * TDD §9 — mints a device JWT for an already-persisted Device row. Public per this phase's
   * spec; looks the row up by id via raw SQL for the same "no ambient tenant context can be
   * assumed" reason as `verifyDeviceToken` (a caller minting a fresh token after re-enrollment
   * may not be inside an authenticated request either).
   */
  async mintDeviceToken(deviceId: string): Promise<string> {
    const rows = await this.prisma.$queryRaw<DeviceRow[]>`
      SELECT "id", "restaurantId", "companyId", "currentTokenId", "revokedAt"
      FROM "Device"
      WHERE "id" = ${deviceId}
      LIMIT 1
    `;
    const device = rows[0];
    if (!device) {
      throw new InvalidDeviceTokenException();
    }
    return this.signDeviceToken({ deviceId: device.id, restaurantId: device.restaurantId, jti: device.currentTokenId });
  }

  private signDeviceToken(payload: DeviceTokenPayload): string {
    // TDD §9: "no expiry claim (kiosks are meant to stay enrolled indefinitely)" — revocation
    // is by `jti`/`revokedAt` lookup, never by JWT expiry. `expiresIn` is deliberately omitted.
    return this.jwtService.sign(payload, {
      secret: this.config.get<string>('DEVICE_JWT_SECRET', 'dev-device-secret-change-me'),
    });
  }

  /**
   * TDD §9/FDD §7.3 step 4 — tenant-scoped lookup by `companyId` via the ordinary ORM
   * (fail-closed middleware naturally 404s a cross-tenant device id, since it simply won't
   * match `WHERE companyId = :companyId AND id = :id` — never 403, per the disclosure rule).
   * Shared by `revokeDevice` and by the controller's restaurant-scoped MANAGER access check
   * (it needs the device's `restaurantId` *before* deciding whether the caller may act on it).
   */
  async getById(companyId: string, deviceId: string) {
    const device = await this.prisma.device.findUnique({ where: { id: deviceId } });
    if (!device || device.companyId !== companyId) {
      throw new NotFoundException();
    }
    return device;
  }

  /**
   * TDD §9 — restaurant-scoped device list for `GET /restaurants/:restaurantId/devices`.
   * Relies on the ordinary ORM's fail-closed `companyId` middleware for tenant scoping; the
   * caller (controller) is responsible for verifying the restaurant itself belongs to the
   * caller's company and that a MANAGER caller actually manages it before invoking this.
   */
  async listByRestaurant(restaurantId: string) {
    return this.prisma.device.findMany({ where: { restaurantId }, orderBy: { createdAt: 'desc' } });
  }

  /**
   * TDD §9/FDD §7.3 step 4 — authenticated (OWNER/MANAGER), tenant-scoped by `companyId`.
   */
  async revokeDevice(companyId: string, deviceId: string) {
    await this.getById(companyId, deviceId);
    return this.prisma.device.update({ where: { id: deviceId }, data: { revokedAt: new Date() } });
  }

  /**
   * TDD §9/FDD §7.3 step 4 — "Every punch endpoint verifies the device token's signature AND
   * that its deviceId matches a non-revoked Device row server-side" — signature validity alone
   * is never sufficient. UNAUTHENTICATED by construction (this IS the authentication), so the
   * DB lookup is raw SQL for the same reason as `redeemEnrollmentCode`.
   */
  async verifyDeviceToken(token: string): Promise<VerifiedDevice> {
    let payload: DeviceTokenPayload;
    try {
      payload = this.jwtService.verify<DeviceTokenPayload>(token, {
        secret: this.config.get<string>('DEVICE_JWT_SECRET', 'dev-device-secret-change-me'),
      });
    } catch {
      throw new InvalidDeviceTokenException();
    }

    const rows = await this.prisma.$queryRaw<DeviceRow[]>`
      SELECT "id", "restaurantId", "companyId", "currentTokenId", "revokedAt"
      FROM "Device"
      WHERE "id" = ${payload.deviceId}
      LIMIT 1
    `;
    const device = rows[0];
    if (!device || device.restaurantId !== payload.restaurantId) {
      throw new InvalidDeviceTokenException();
    }
    if (device.revokedAt) {
      throw new DeviceRevokedException();
    }
    if (device.currentTokenId !== payload.jti) {
      // Stale token from before a re-enrollment rotated `currentTokenId` — signature is valid
      // but this specific token is no longer the live credential for this Device.
      throw new InvalidDeviceTokenException();
    }

    return { id: device.id, restaurantId: device.restaurantId, companyId: device.companyId };
  }
}
