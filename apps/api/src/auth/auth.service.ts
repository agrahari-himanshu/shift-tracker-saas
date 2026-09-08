import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const PASSWORD_BCRYPT_COST = 12;
const EMAIL_VERIFICATION_TTL_HOURS = 24;
const PASSWORD_RESET_TTL_HOURS = 1;
const REFRESH_TOKEN_TTL_DAYS = 30;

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
  ) {}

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

    // TDD §7.4 — harmless no-op pre-billing; `billing` (Phase B0) will register a listener.
    this.eventEmitter.emit('company.created', {
      companyId: company.id,
      ownerUserId: user.id,
    } satisfies CompanyCreatedEventPayload);

    // Fire-and-forget: must never block or fail the signup response.
    void this.sendVerificationEmail(user.id, user.email);

    const accessToken = await this.signAccessToken({ userId: user.id, companyId: company.id, role: 'OWNER' });
    const refreshToken = await this.issueRefreshToken(user.id);

    return {
      user: this.toUserResponseDto(user),
      memberships: [membership],
      accessToken,
      expiresIn: this.accessTokenExpiresInSeconds(),
      refreshToken,
    };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Generic message either way — no account-enumeration via response shape (US-1.2).
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password.');
    }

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

    // Fetch all memberships for context (frontend TDD §9 — AuthContext hydration).
    const memberships = await this.prisma.companyMembership.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });

    const accessToken = await this.signAccessToken({
      userId: user.id,
      companyId,
      role,
      isPlatformAdmin: user.isPlatformAdmin,
    });
    const refreshToken = await this.issueRefreshToken(user.id);

    return { user: this.toUserResponseDto(user), memberships, accessToken, expiresIn: this.accessTokenExpiresInSeconds(), refreshToken };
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

    // Fetch all memberships for context (frontend TDD §9 — AuthContext hydration).
    const memberships = await this.prisma.companyMembership.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });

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

    return { accessToken, user: this.toUserResponseDto(user), memberships, expiresIn: this.accessTokenExpiresInSeconds(), refreshToken: newRawRefreshToken };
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
