import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { authenticator } from 'otplib';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { decryptMfaSecret, encryptMfaSecret, parseMfaEncryptionKey } from './mfa-encryption.util';

// Same cost factor as password hashing (TDD §6.8 — "bcrypt-hashed at rest, same cost factor as
// passwords, §6"). Kept as its own constant (not imported from AuthService) since AuthService
// doesn't export its PASSWORD_BCRYPT_COST — both are pinned to the same TDD-mandated value.
const RECOVERY_CODE_BCRYPT_COST = 12;

// TOTP defaults (RFC 6238): 6 digits, 30s period, SHA-1 — the values every mainstream
// authenticator app (Google Authenticator, Authy, 1Password, etc.) assumes and otplib's
// `authenticator` singleton ships out of the box. `window: 1` tolerates one 30s step of clock
// drift either side, matching common authenticator-app UX expectations without materially
// widening the guessable window. Set once at module load — `authenticator` is a shared
// singleton across the whole process, so this configures it globally for this app.
authenticator.options = { window: 1 };

// Not specified numerically by the TDD/FDD; chosen to match the common "one-time reveal batch"
// size used by comparable products (GitHub uses 10) — large enough to cover realistic lost-
// device recovery scenarios without an unbounded list to hash/store/audit.
const RECOVERY_CODE_COUNT = 10;

export interface MfaEnrollResult {
  secret: string;
  otpauthUri: string;
}

export interface MfaVerifyEnrollmentResult {
  recoveryCodes: string[];
  enabledAt: Date;
}

/**
 * TDD §6.8 (implements FDD §7.1) — TOTP enrollment/verification/disable and recovery-code
 * issuance/consumption for `UserMfa`. Owns:
 *  - AES-256-GCM encrypt/decrypt of the stored TOTP secret (`mfa-encryption.util.ts`)
 *  - TOTP generation/verification (RFC 6238, via `otplib`)
 *  - Recovery code issuance (bcrypt-hashed, one-time reveal) and single-use consumption
 *  - Direct `AuditLogService` writes for enroll/verify/disable/recovery-code-consumption —
 *    `AuditLogInterceptor`'s `@Audit(...)` decorator assumes an entity id recoverable from
 *    `response.id`/a route param (TDD §13.3), which doesn't hold for these endpoints (the
 *    enroll/verify/disable responses never expose the internal `UserMfa.id`, and `/challenge`
 *    is unauthenticated pre-verification) — same direct-call precedent already used by
 *    `AbandonedShiftHandler`/`DataErasureService`/`UserDataLifecycleController` for writes with
 *    no `@Audit`-decorated controller method backing them.
 *
 * Deliberately has no notion of `companyId` scoping on `UserMfa`/`RecoveryCode` themselves
 * (see the schema doc comment) — `resolveCompanyIdForAudit` below exists only to populate
 * `AuditLog.companyId`, which stays nullable for a Platform Admin account (no membership row
 * at all), matching `AuditLog.companyId`'s existing nullable-for-platform-actions contract.
 */
@Injectable()
export class MfaService {
  private readonly encryptionKey: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly auditLogService: AuditLogService,
  ) {
    // Dev-only fallback (64 hex chars = 32 bytes) so a fresh clone with no `.env` set still
    // boots; every real environment must set its own `MFA_ENCRYPTION_KEY` (see .env.example).
    this.encryptionKey = parseMfaEncryptionKey(
      this.config.get<string>('MFA_ENCRYPTION_KEY', '0'.repeat(64)),
    );
  }

  async isEnabled(userId: string): Promise<boolean> {
    const userMfa = await this.prisma.userMfa.findUnique({ where: { userId } });
    return Boolean(userMfa?.enabledAt);
  }

  /**
   * `POST /auth/mfa/enroll` — generates a fresh secret and stores it encrypted with
   * `enabledAt` left null (pending confirmation). Upserts: re-calling before `/verify`
   * confirms simply replaces the pending secret (e.g. the user re-scans a fresh QR code).
   * Rejects (409) if MFA is already enabled — disable first, matching the "no bare toggle,
   * disable is its own re-authenticated action" rule (TDD §6.8) rather than silently rotating
   * an active secret out from under a confirmed enrollment.
   */
  async enroll(userId: string, email: string): Promise<MfaEnrollResult> {
    const existing = await this.prisma.userMfa.findUnique({ where: { userId } });
    if (existing?.enabledAt) {
      throw new ConflictException('MFA is already enabled for this account. Disable it before re-enrolling.');
    }

    const secret = authenticator.generateSecret();
    const secretEncrypted = encryptMfaSecret(secret, this.encryptionKey);

    const userMfa = await this.prisma.userMfa.upsert({
      where: { userId },
      create: { userId, secretEncrypted },
      update: { secretEncrypted, enabledAt: null },
    });

    await this.auditLogService.record({
      companyId: await this.resolveCompanyIdForAudit(userId),
      actorUserId: userId,
      action: 'mfa.enroll_started',
      entityType: 'UserMfa',
      entityId: userMfa.id,
      metadata: null,
    });

    return {
      secret,
      otpauthUri: authenticator.keyuri(email, 'Shift Tracker', secret),
    };
  }

  /**
   * `POST /auth/mfa/verify` — confirms the pending enrollment with the first TOTP code, sets
   * `enabledAt`, and issues the one-time-reveal recovery code batch (bcrypt-hashed at rest,
   * TDD §6.8's same-cost-as-password rule).
   */
  async confirmEnrollment(userId: string, code: string): Promise<MfaVerifyEnrollmentResult> {
    const userMfa = await this.prisma.userMfa.findUnique({ where: { userId } });
    if (!userMfa || userMfa.enabledAt) {
      throw new ConflictException('No pending MFA enrollment to confirm for this account.');
    }

    const secret = decryptMfaSecret(userMfa.secretEncrypted, this.encryptionKey);
    if (!authenticator.check(code, secret)) {
      throw new UnauthorizedException('Invalid verification code.');
    }

    const recoveryCodes = this.generateRecoveryCodes();
    const enabledAt = new Date();

    // bcrypt-hash every code (plain async work, no Prisma call) BEFORE building the
    // `$transaction([...])` array — the array form requires each element to still be an
    // un-awaited `PrismaPromise` so Prisma can batch them into one interactive transaction;
    // awaiting a `.create(...)` call before handing it to `$transaction` would execute it
    // immediately, outside the transaction, exactly like `AuditLogService.buildRecordOp`'s doc
    // comment on batching an un-awaited write into a transaction alongside another write.
    const codeHashes = await Promise.all(recoveryCodes.map((raw) => bcrypt.hash(raw, RECOVERY_CODE_BCRYPT_COST)));

    await this.prisma.$transaction([
      this.prisma.userMfa.update({ where: { id: userMfa.id }, data: { enabledAt } }),
      ...codeHashes.map((codeHash) => this.prisma.recoveryCode.create({ data: { userMfaId: userMfa.id, codeHash } })),
    ]);

    await this.auditLogService.record({
      companyId: await this.resolveCompanyIdForAudit(userId),
      actorUserId: userId,
      action: 'mfa.enabled',
      entityType: 'UserMfa',
      entityId: userMfa.id,
      metadata: { recoveryCodesIssued: recoveryCodes.length },
    });

    return { recoveryCodes, enabledAt };
  }

  /**
   * Verifies a second-factor code against an *enabled* `UserMfa` — tries TOTP first, then
   * falls back to an unconsumed recovery code. Used by both `/auth/mfa/challenge` (login
   * completion) and `/auth/mfa/disable` (re-authentication). Consumes the recovery code (marks
   * `consumedAt`) and audits the consumption as its own event, distinct from whatever action
   * the caller is completing (challenge vs. disable) — TDD §6.8 lists recovery-code consumption
   * as its own audited state transition.
   */
  async verifyEnabledCode(userId: string, code: string): Promise<{ valid: boolean; usedRecoveryCode: boolean }> {
    const userMfa = await this.prisma.userMfa.findUnique({ where: { userId }, include: { recoveryCodes: true } });
    if (!userMfa?.enabledAt) {
      return { valid: false, usedRecoveryCode: false };
    }

    const secret = decryptMfaSecret(userMfa.secretEncrypted, this.encryptionKey);
    if (authenticator.check(code, secret)) {
      return { valid: true, usedRecoveryCode: false };
    }

    // Sequential, not parallelized: bounded by RECOVERY_CODE_COUNT (10) unconsumed candidates at
    // most, and bcrypt.compare is deliberately expensive per call — no correctness or
    // performance reason to run all 10 concurrently just to find (at most) one match.
    for (const recoveryCode of userMfa.recoveryCodes) {
      if (recoveryCode.consumedAt) continue;
      const matches = await bcrypt.compare(code, recoveryCode.codeHash);
      if (matches) {
        // Optimistic conditional update — same `WHERE consumedAt IS NULL`, zero-rows-affected
        // pattern TDD §6.8/§9 uses for `DeviceEnrollmentCode` redemption. A plain `findUnique`
        // then unconditional `update` (the earlier version of this method) let two concurrent
        // requests presenting the *same* recovery code both observe `consumedAt: null` and both
        // succeed — double-consuming a single-use code. Re-checking `consumedAt: null` inside
        // the `WHERE` closes that TOCTOU gap: only the request that actually flips the row wins;
        // the loser sees `count === 0` and falls through to the "invalid" result below rather
        // than being treated as having presented a valid code.
        const { count } = await this.prisma.recoveryCode.updateMany({
          where: { id: recoveryCode.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        if (count !== 1) {
          continue;
        }
        await this.auditLogService.record({
          companyId: await this.resolveCompanyIdForAudit(userId),
          actorUserId: userId,
          action: 'mfa.recovery_code_consumed',
          entityType: 'UserMfa',
          entityId: userMfa.id,
          metadata: { recoveryCodeId: recoveryCode.id },
        });
        return { valid: true, usedRecoveryCode: true };
      }
    }

    return { valid: false, usedRecoveryCode: false };
  }

  /**
   * `POST /auth/mfa/disable` — TDD §6.8's symmetric revoke path: requires the current password
   * AND a valid TOTP/recovery code, never a bare toggle. Removes the `UserMfa` row (and its
   * `RecoveryCode`s) entirely rather than merely clearing `enabledAt`, so a future re-enrollment
   * starts from a clean pending state rather than resurrecting a disabled secret.
   */
  async disable(userId: string, password: string, code: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const userMfa = await this.prisma.userMfa.findUnique({ where: { userId } });
    if (!userMfa?.enabledAt) {
      throw new ConflictException('MFA is not enabled for this account.');
    }

    const codeResult = await this.verifyEnabledCode(userId, code);
    if (!codeResult.valid) {
      throw new UnauthorizedException('Invalid TOTP or recovery code.');
    }

    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userMfaId: userMfa.id } }),
      this.prisma.userMfa.delete({ where: { id: userMfa.id } }),
    ]);

    await this.auditLogService.record({
      companyId: await this.resolveCompanyIdForAudit(userId),
      actorUserId: userId,
      action: 'mfa.disabled',
      entityType: 'UserMfa',
      entityId: userMfa.id,
      metadata: { usedRecoveryCode: codeResult.usedRecoveryCode },
    });
  }

  private generateRecoveryCodes(): string[] {
    return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
      const raw = randomBytes(5).toString('hex').toUpperCase();
      return `${raw.slice(0, 5)}-${raw.slice(5)}`;
    });
  }

  /**
   * Best-effort `AuditLog.companyId` resolution for an MFA action — mirrors
   * `AuthService.login`'s own "first membership, ordered by createdAt" resolution. Returns
   * `null` for a Platform Admin account (no `CompanyMembership` row at all), which is the
   * honest value for a platform-level actor, not a bug to work around (`AuditLog.companyId`
   * is nullable for exactly this reason).
   */
  private async resolveCompanyIdForAudit(userId: string): Promise<string | null> {
    const membership = await this.prisma.companyMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return membership?.companyId ?? null;
  }
}
