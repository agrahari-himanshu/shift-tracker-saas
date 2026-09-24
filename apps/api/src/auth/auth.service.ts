import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { bootstrapLookup } from '../common/prisma/bootstrap-lookup';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { NotificationsService } from '../notifications/notifications.service';
import { MfaService } from './mfa.service';

const PASSWORD_BCRYPT_COST = 12;
const EMAIL_VERIFICATION_TTL_HOURS = 24;
const PASSWORD_RESET_TTL_HOURS = 1;
const REFRESH_TOKEN_TTL_DAYS = 30;
// TDD §6.8 — short-lived on purpose: this token's only job is to carry "first factor already
// verified, waiting on second factor" across the gap between POST /auth/login and
// POST /auth/mfa/challenge, not to be a session credential of its own.
const MFA_CHALLENGE_TOKEN_TTL_MINUTES = 10;
// Distinguishes this token's payload shape from an ordinary `AccessTokenPayload` (JwtStrategy
// never sees this token — it's verified directly in `completeMfaChallenge()`, never through
// `JwtAuthGuard` — but the `purpose` claim still guards against a challenge token being
// mistakenly accepted anywhere an access token is expected, or vice versa).
const MFA_CHALLENGE_TOKEN_PURPOSE = 'mfa-challenge';

export interface CompanyCreatedEventPayload {
  companyId: string;
  ownerUserId: string;
  requestedPlanKey?: string;
}

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(32).toString('hex');
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'company'
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly eventEmitter: EventEmitter2,
    private readonly logger: PinoLogger,
    private readonly mfaService: MfaService,
  ) {
    this.logger.setContext('AuthService');
  }

  private async signAccessToken(params: { userId: string; companyId?: string; role?: string; isPlatformAdmin?: boolean }) {
    return this.jwt.signAsync({
      sub: params.userId,
      companyId: params.companyId,
      role: params.role,
      isPlatformAdmin: params.isPlatformAdmin,
    });
  }

  /**
   * Mint an access token for a user who just gained (or already held) membership via
   * invite acceptance (TDD §6.4/§6.5). Kept public and thin — `CompaniesService` has no
   * business re-deriving JWT-signing details itself, so it calls through here rather than
   * duplicating `signAccessToken`'s secret/expiry handling.
   */
  async issueAccessTokenForMembership(params: { userId: string; companyId: string; role: string }) {
    const accessToken = await this.signAccessToken({
      userId: params.userId,
      companyId: params.companyId,
      role: params.role,
    });
    return { accessToken, expiresIn: this.accessTokenExpiresInSeconds() };
  }

  private accessTokenExpiresInSeconds(): number {
    const raw = this.config.get<string>('JWT_ACCESS_EXPIRATION', '15m');
    const match = /^(\d+)([smhd])$/.exec(raw);
    if (!match) return 900;
    const value = Number(match[1]);
    const unit = match[2];
    const multiplier = { s: 1, m: 60, h: 3600, d: 86400 }[unit] ?? 60;
    return value * multiplier;
  }

  /**
   * Shape the raw Prisma User into the plain fields UserResponseDto exposes, leaving Date
   * values as Date objects. Serialization (via UserResponseDto's @Transform decorators) happens
   * exactly once, at the outermost boundary — the controller's plainToInstance(AuthTokensResponseDto, ...)
   * call, which recurses into this nested `user` field because AuthTokensResponseDto.user carries
   * @Type(() => UserResponseDto). Doing it here too would double-apply @Transform and throw
   * (class-transformer would call .toISOString() on a string already converted the first time).
   * Excludes sensitive fields like passwordHash by simply not including them (TDD §13.2).
   */
  private toUserResponseDto(user: { id: string; email: string; emailVerifiedAt: Date | null; isPlatformAdmin: boolean; createdAt: Date }) {
    return {
      id: user.id,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      isPlatformAdmin: user.isPlatformAdmin,
      createdAt: user.createdAt,
    };
  }

  /**
   * Fetch context for both kinds of web-admin user: Company Owners/company-level Managers
   * (a `CompanyMembership` row) and Restaurant-Manager-only users (a `RestaurantManager` row
   * with no `CompanyMembership` at all — see CompaniesService's MANAGER-with-restaurantId
   * invite path). Used by login/refresh; signup skips this since a brand-new company has
   * neither RestaurantManager rows nor any membership besides the one just created.
   *
   * `CompanyMembership` was deliberately never added to `TENANT_SCOPED_MODELS` (TDD §4.1) —
   * it's the original "discover my own tenant" mechanism for company-level users, so the plain
   * `findMany` above is fine with no `companyId` in context. `RestaurantManager` IS in
   * `TENANT_SCOPED_MODELS`, though, so a plain `findMany` here (called from `login`/`refresh`,
   * both pre-auth with no `companyId` resolved yet) trips `tenantScopingMiddleware`'s
   * fail-closed throw. This is the same "discover my own tenant" shape TDD §4.2's 2026-09-08
   * revision note already established for Invite.tokenHash/DeviceEnrollmentCode.code/Device.id
   * (and BILLING_FDD's Subscription.providerSubscriptionId/providerCustomerId) — another
   * instance of that existing pattern, not a new mechanism, via the shared `bootstrapLookup()`
   * helper. Unlike those single-row lookups, this one is a `findMany` keyed by `userId` rather
   * than a unique token/code/id — a user can legitimately manage multiple restaurants — so the
   * matching `restaurant_manager_bootstrap_lookup` RLS policy (migration
   * `20260915020000_add_restaurant_manager_rls_bootstrap_lookup_policy`) admits every row whose
   * `userId` equals the session variable, not just one.
   *
   * Deliberately NOT `include: { restaurant: ... }` on that bootstrap read: `Restaurant` is
   * itself RLS-protected (`tenant_isolation`, requiring `app.current_company_id`) with no
   * bootstrap policy of its own, and the bootstrap read only ever sets
   * `app.bootstrap_restaurant_manager_user_id` — a joined/nested `Restaurant` fetch would be
   * silently filtered to zero rows by RLS, not throw, which would surface as every restaurant
   * name coming back empty rather than a 500. Instead, restaurant names are fetched in a
   * second pass, per distinct `companyId` already present on the (RLS-verified)
   * `RestaurantManager` rows — legitimate, system-derived values, not client input — using
   * `runWithTenantContext()` to re-establish ordinary fail-closed tenant scoping for that read
   * (same pattern as `AiScheduleHandler`/`AbandonedShiftHandler`/`BillingEventHandler`).
   */
  private async fetchMembershipsAndAssignments(userId: string) {
    const [memberships, restaurantManagers] = await Promise.all([
      this.prisma.companyMembership.findMany({
        where: { userId },
        include: { company: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      bootstrapLookup(
        this.prisma,
        'app.bootstrap_restaurant_manager_user_id',
        userId,
        () =>
          this.prisma.restaurantManager.findMany({
            where: { userId },
            select: { restaurantId: true, companyId: true },
          }),
      ),
    ]);

    const restaurantNameById = await this.fetchRestaurantNamesByCompany(restaurantManagers);

    return {
      memberships: memberships.map((m) => ({
        id: m.id,
        companyId: m.companyId,
        companyName: m.company.name,
        role: m.role,
      })),
      restaurantAssignments: restaurantManagers.map((rm) => ({
        restaurantId: rm.restaurantId,
        restaurantName: restaurantNameById.get(rm.restaurantId) ?? '',
        companyId: rm.companyId,
      })),
    };
  }

  /**
   * Second pass for `fetchMembershipsAndAssignments`: resolves restaurant names for a set of
   * already-verified `{ restaurantId, companyId }` pairs, one `runWithTenantContext()` scope
   * per distinct `companyId` so the ordinary `tenantScopingMiddleware`/RLS path handles the
   * read normally (both the `companyId` filter injection and `app.current_company_id`).
   */
  private async fetchRestaurantNamesByCompany(
    restaurantManagers: { restaurantId: string; companyId: string }[],
  ): Promise<Map<string, string>> {
    const restaurantIdsByCompany = new Map<string, string[]>();
    for (const rm of restaurantManagers) {
      const ids = restaurantIdsByCompany.get(rm.companyId) ?? [];
      ids.push(rm.restaurantId);
      restaurantIdsByCompany.set(rm.companyId, ids);
    }

    const restaurantNameById = new Map<string, string>();
    await Promise.all(
      Array.from(restaurantIdsByCompany.entries()).map(([companyId, restaurantIds]) =>
        runWithTenantContext({ companyId }, async () => {
          const restaurants = await this.prisma.restaurant.findMany({
            where: { id: { in: restaurantIds } },
            select: { id: true, name: true },
          });
          for (const restaurant of restaurants) {
            restaurantNameById.set(restaurant.id, restaurant.name);
          }
        }),
      ),
    );
    return restaurantNameById;
  }

  async signup(email: string, password: string, companyName: string) {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_BCRYPT_COST);
    const baseSlug = slugify(companyName);

    const { user, company, membership } = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({ data: { email, passwordHash } });

      let slug = baseSlug;
      let suffix = 0;
      // Slug collisions are rare but not impossible; retry with a numeric suffix.
      while (true) {
        const clash = await tx.company.findUnique({ where: { slug } });
        if (!clash) break;
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }

      const createdCompany = await tx.company.create({
        data: {
          name: companyName,
          slug,
          ownerUserId: createdUser.id,
        },
      });

      const createdMembership = await tx.companyMembership.create({
        data: {
          userId: createdUser.id,
          companyId: createdCompany.id,
          role: 'OWNER',
        },
      });

      return { user: createdUser, company: createdCompany, membership: createdMembership };
    });

    // TDD §7.4 / BILLING_FDD §7 — `billing`'s `CompanyCreatedListener` is a load-bearing
    // consumer of this event: it creates the initial Subscription row the client expects to
    // exist as soon as signup returns. `emitAsync` + `await` (rather than a fire-and-forget
    // `emit`) is required so that row is committed before the HTTP response is sent — otherwise
    // an immediate `GET /billing/subscription` can race the listener and see a spurious 404.
    //
    // `emitAsync` resolves via `Promise.all` over every `company.created` listener, so an
    // uncaught exception in any one of them would otherwise propagate here and fail an HTTP
    // response for a signup whose User/Company/CompanyMembership transaction has *already
    // committed* — and since this method 409s on an existing email, that account would have no
    // self-service way to retry. `CompanyCreatedListener` already catches its own known/unknown
    // failure modes and never rejects, but `auth` has no visibility into `billing`'s internals
    // (TDD §7.1's one-directional rule) and must not let signup's own success depend on every
    // present-and-future listener of this event being equally careful — catch and log here too,
    // same "no Subscription row yet is a safe degraded state, not a failed signup" contract.
    try {
      await this.eventEmitter.emitAsync('company.created', {
        companyId: company.id,
        ownerUserId: user.id,
      } satisfies CompanyCreatedEventPayload);
    } catch (err) {
      this.logger.error({ companyId: company.id, err }, 'signup: company.created listener(s) failed, continuing signup');
    }

    // Fire-and-forget: must never block or fail the signup response.
    void this.sendVerificationEmail(user.id, user.email);

    const accessToken = await this.signAccessToken({ userId: user.id, companyId: company.id, role: 'OWNER' });
    const refreshToken = await this.issueRefreshToken(user.id);

    return {
      user: this.toUserResponseDto(user),
      memberships: [{ id: membership.id, companyId: membership.companyId, companyName: company.name, role: membership.role }],
      restaurantAssignments: [],
      accessToken,
      expiresIn: this.accessTokenExpiresInSeconds(),
      refreshToken,
    };
  }

  /**
   * TDD §6.8 (implements FDD §7.1) — once `enabledAt` is set on a user's `UserMfa` row, first-
   * factor success here must NOT issue session tokens: it returns a short-lived
   * `mfaChallengeToken` instead, and the caller completes login via `completeMfaChallenge()`
   * (`POST /auth/mfa/challenge`). A user with no `UserMfa` row, or one whose enrollment was
   * never confirmed (`enabledAt` still null), logs in exactly as before this feature existed.
   */
  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Generic message either way — no account-enumeration via response shape (US-1.2).
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (await this.mfaService.isEnabled(user.id)) {
      return {
        mfaRequired: true as const,
        mfaChallengeToken: await this.signMfaChallengeToken(user.id),
      };
    }

    // `mfaRequired: false` explicitly present (not just absent) on this branch too — makes this
    // a proper discriminated union on the literal `mfaRequired` field so
    // `AuthController.login`'s `if (result.mfaRequired)` narrows reliably, rather than relying
    // on the pre-MFA object shape's `mfaRequired` key being entirely absent.
    const fullResult = await this.buildFullLoginResult(user);
    return { mfaRequired: false as const, ...fullResult };
  }

  /**
   * `POST /auth/mfa/challenge` (TDD §6.8) — the second step of login. Verifies the short-lived
   * challenge token minted by `login()`, then a TOTP or recovery code via `MfaService`, and on
   * success issues the same access/refresh token pair an ordinary (non-MFA) login would have.
   */
  async completeMfaChallenge(rawChallengeToken: string, code: string) {
    const userId = await this.verifyMfaChallengeToken(rawChallengeToken);

    const codeResult = await this.mfaService.verifyEnabledCode(userId, code);
    if (!codeResult.valid) {
      throw new UnauthorizedException('Invalid TOTP or recovery code.');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.buildFullLoginResult(user);
  }

  /**
   * Resolves (and fully verifies — signature + expiry + `purpose` claim) the `userId` a given
   * `mfaChallengeToken` was minted for, without consuming a second factor. Exists so
   * `AuthController.mfaChallenge` can rate-limit brute-force attempts against the fixed,
   * account-scoped key `throttle:mfa-challenge:<userId>` (TDD §12) BEFORE checking the
   * TOTP/recovery code — rate-limiting by the token itself instead would be bypassable, since
   * `login()` mints a fresh token on every successful password login, letting an attacker who
   * already knows the password just re-call `POST /auth/login` to obtain a fresh, unthrottled
   * bucket and keep brute-forcing the second factor indefinitely.
   */
  async resolveMfaChallengeUserId(rawChallengeToken: string): Promise<string> {
    return this.verifyMfaChallengeToken(rawChallengeToken);
  }

  private async verifyMfaChallengeToken(rawChallengeToken: string): Promise<string> {
    let payload: { sub: string; purpose: string };
    try {
      payload = await this.jwt.verifyAsync(rawChallengeToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired MFA challenge token.');
    }
    if (payload.purpose !== MFA_CHALLENGE_TOKEN_PURPOSE) {
      throw new UnauthorizedException('Invalid or expired MFA challenge token.');
    }
    return payload.sub;
  }

  private async signMfaChallengeToken(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, purpose: MFA_CHALLENGE_TOKEN_PURPOSE },
      { expiresIn: `${MFA_CHALLENGE_TOKEN_TTL_MINUTES}m` },
    );
  }

  /**
   * Shared tail of a completed login (ordinary or post-MFA-challenge): resolve the user's
   * primary company/role, fetch full membership/restaurant-assignment context, and issue a
   * fresh access + refresh token pair. Extracted so `login()` (no-MFA path) and
   * `completeMfaChallenge()` (post-MFA path) produce byte-identical response shapes.
   */
  private async buildFullLoginResult(user: { id: string; isPlatformAdmin: boolean; email: string; emailVerifiedAt: Date | null; createdAt: Date }) {
    let companyId: string | undefined;
    let role: string | undefined;

    if (!user.isPlatformAdmin) {
      const membership = await this.prisma.companyMembership.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
      });
      if (membership) {
        // Suspension is enforced by TenantGuard on subsequent requests, not here — a
        // suspended company's owner can still authenticate; every following request 403s.
        companyId = membership.companyId;
        role = membership.role;
      }
    }

    // Fetch all memberships + restaurant assignments for context (frontend TDD §9 — AuthContext
    // hydration; a Restaurant-Manager-only user has no CompanyMembership row at all).
    const { memberships, restaurantAssignments } = await this.fetchMembershipsAndAssignments(user.id);

    const accessToken = await this.signAccessToken({
      userId: user.id,
      companyId,
      role,
      isPlatformAdmin: user.isPlatformAdmin,
    });
    const refreshToken = await this.issueRefreshToken(user.id);

    return {
      user: this.toUserResponseDto(user),
      memberships,
      restaurantAssignments,
      accessToken,
      expiresIn: this.accessTokenExpiresInSeconds(),
      refreshToken,
    };
  }

  private async issueRefreshToken(userId: string): Promise<string> {
    const raw = generateRawToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: hashToken(raw), expiresAt },
    });
    return raw;
  }

  /** TDD §6/US-1.3 — rotation-on-use; reuse of an already-revoked token revokes the whole family. */
  async refresh(rawRefreshToken: string) {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (existing.revokedAt) {
      // Reuse of a revoked token: session-hijack containment — revoke every refresh token
      // this user holds (this schema has no separate per-device family concept, so "the
      // entire token family for that user" is every RefreshToken row they own).
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected; all sessions revoked.');
    }

    if (existing.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token has expired.');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: existing.userId } });

    let companyId: string | undefined;
    let role: string | undefined;
    if (!user.isPlatformAdmin) {
      const membership = await this.prisma.companyMembership.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
      });
      if (membership) {
        companyId = membership.companyId;
        role = membership.role;
      }
    }

    // Fetch all memberships + restaurant assignments for context (frontend TDD §9 — AuthContext
    // hydration; a Restaurant-Manager-only user has no CompanyMembership row at all).
    const { memberships, restaurantAssignments } = await this.fetchMembershipsAndAssignments(user.id);

    const [, newRawRefreshToken] = await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
      const raw = generateRawToken();
      const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
      await tx.refreshToken.create({ data: { userId: user.id, tokenHash: hashToken(raw), expiresAt } });
      return [true, raw];
    });

    const accessToken = await this.signAccessToken({
      userId: user.id,
      companyId,
      role,
      isPlatformAdmin: user.isPlatformAdmin,
    });

    return {
      accessToken,
      user: this.toUserResponseDto(user),
      memberships,
      restaurantAssignments,
      expiresIn: this.accessTokenExpiresInSeconds(),
      refreshToken: newRawRefreshToken,
    };
  }

  async sendVerificationEmail(userId: string, email: string): Promise<void> {
    const raw = generateRawToken();
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000);
    await this.prisma.emailVerificationToken.create({
      data: { userId, tokenHash: hashToken(raw), expiresAt },
    });
    const link = this.notifications.buildLink('/verify-email', raw);
    await this.notifications.send('email-verification', email, { link, expiresInHours: EMAIL_VERIFICATION_TTL_HOURS });
  }

  /** US-1.4 — expired/consumed → 400; re-verifying an already-verified account is a no-op. */
  async verifyEmail(rawToken: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const record = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
    if (!record) {
      throw new UnauthorizedException('Invalid verification token.');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: record.userId } });
    if (user.emailVerifiedAt) {
      return; // no-op: already verified
    }

    if (record.consumedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('This verification link has expired or was already used.');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } }),
      this.prisma.emailVerificationToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
    ]);
  }

  /** US-1.5 — always resolves; never discloses whether the email exists. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const raw = generateRawToken();
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_HOURS * 60 * 60 * 1000);
    await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(raw), expiresAt } });
    const link = this.notifications.buildLink('/reset-password', raw);
    await this.notifications.send('password-reset', user.email, { link, expiresInHours: PASSWORD_RESET_TTL_HOURS });
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.consumedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('This reset link has expired or was already used.');
    }

    const passwordHash = await bcrypt.hash(newPassword, PASSWORD_BCRYPT_COST);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
      // A password reset kills existing sessions (US-1.5).
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  /** TDD §6/US-1.3 — always resolves; never discloses whether the email exists. */
  async resendVerificationEmail(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    // Fire-and-forget: must never block or fail the response
    void this.sendVerificationEmail(user.id, user.email);
  }
}
