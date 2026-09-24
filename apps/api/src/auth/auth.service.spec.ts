import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

function hashToken(raw: string) {
  return createHash('sha256').update(raw).digest('hex');
}

function makePrismaStub(tokens: Array<{ id: string; userId: string; tokenHash: string; revokedAt: Date | null; expiresAt: Date }>) {
  const users = [{ id: 'u1', email: 'u1@example.com', passwordHash: 'x', isPlatformAdmin: false }];
  const refreshToken = {
    findUnique: jest.fn(async ({ where }: any) => tokens.find((t) => t.tokenHash === where.tokenHash) ?? null),
    updateMany: jest.fn(async ({ where, data }: any) => {
      tokens.filter((t) => t.userId === where.userId && t.revokedAt === null).forEach((t) => Object.assign(t, data));
    }),
    update: jest.fn(async ({ where, data }: any) => {
      const t = tokens.find((x) => x.id === where.id);
      if (t) Object.assign(t, data);
    }),
    create: jest.fn(async ({ data }: any) => {
      tokens.push({ id: `t${tokens.length + 1}`, revokedAt: null, ...data });
    }),
  };
  return {
    refreshToken,
    user: {
      findUniqueOrThrow: jest.fn(async ({ where }: any) => users.find((u) => u.id === where.id)),
    },
    companyMembership: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
    restaurantManager: {
      findMany: jest.fn(async () => []),
    },
    // `bootstrapLookup()` (used by `fetchMembershipsAndAssignments`, called from both
    // `refresh()` and the MFA login paths below) batches a `SET LOCAL`-style raw statement
    // alongside the actual read into one `$transaction([...])` array — pre-existing gap in this
    // stub (unrelated to MFA) that also blocked `refresh()`'s own tests; `$executeRaw` just
    // needs to resolve to something, its value is discarded (`const [, result] = ...`).
    $executeRaw: jest.fn(() => Promise.resolve(0)),
    $transaction: jest.fn(async (arg: any) => {
      if (typeof arg === 'function') return arg({ refreshToken });
      return Promise.all(arg);
    }),
  } as any;
}

describe('AuthService.refresh — rotation & reuse detection (US-1.3)', () => {
  const jwt = { signAsync: jest.fn(async () => 'signed.jwt.token') } as any;
  const config = { get: jest.fn((_key: string, def: unknown) => def) } as any;
  const notifications = { send: jest.fn(), buildLink: jest.fn(() => 'http://link') } as any;
  const eventEmitter = { emit: jest.fn(), emitAsync: jest.fn(async () => []) } as any;
  const logger = { setContext: jest.fn(), error: jest.fn() } as any;
  const mfaService = { isEnabled: jest.fn(async () => false) } as any;

  it('rotates on use: old token becomes revoked, a new one is issued', async () => {
    const rawOld = 'raw-old-token';
    const tokens = [{ id: 't1', userId: 'u1', tokenHash: hashToken(rawOld), revokedAt: null, expiresAt: new Date(Date.now() + 1000) }];
    const prisma = makePrismaStub(tokens);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter, logger, mfaService);

    const result = await service.refresh(rawOld);
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(tokens.find((t) => t.id === 't1')!.revokedAt).not.toBeNull();
    expect(tokens.length).toBe(2);
  });

  it('reuse of an already-revoked token revokes the whole family and throws 401', async () => {
    const rawRevoked = 'raw-revoked-token';
    const tokens = [
      { id: 't1', userId: 'u1', tokenHash: hashToken(rawRevoked), revokedAt: new Date(), expiresAt: new Date(Date.now() + 1000) },
      { id: 't2', userId: 'u1', tokenHash: hashToken('raw-other-active'), revokedAt: null, expiresAt: new Date(Date.now() + 1000) },
    ];
    const prisma = makePrismaStub(tokens);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter, logger, mfaService);

    await expect(service.refresh(rawRevoked)).rejects.toThrow(UnauthorizedException);
    // The whole family (every non-revoked token for that user) is now revoked too.
    expect(tokens.find((t) => t.id === 't2')!.revokedAt).not.toBeNull();
  });

  it('an unknown token is rejected with 401', async () => {
    const prisma = makePrismaStub([]);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter, logger, mfaService);
    await expect(service.refresh('never-issued')).rejects.toThrow(UnauthorizedException);
  });

  it('an expired (but not revoked) token is rejected with 401', async () => {
    const rawExpired = 'raw-expired';
    const tokens = [{ id: 't1', userId: 'u1', tokenHash: hashToken(rawExpired), revokedAt: null, expiresAt: new Date(Date.now() - 1000) }];
    const prisma = makePrismaStub(tokens);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter, logger, mfaService);
    await expect(service.refresh(rawExpired)).rejects.toThrow(UnauthorizedException);
  });
});

describe('AuthService.signup — company.created failure isolation (TDD §7.4)', () => {
  function makeSignupPrismaStub() {
    return {
      user: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({
          id: 'user-1',
          email: data.email,
          passwordHash: data.passwordHash,
          emailVerifiedAt: null,
          isPlatformAdmin: false,
          createdAt: new Date(),
        })),
      },
      company: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({ id: 'company-1', ...data })),
      },
      companyMembership: {
        create: jest.fn(async ({ data }: any) => ({ id: 'membership-1', ...data })),
      },
      emailVerificationToken: { create: jest.fn(async () => ({})) },
      refreshToken: { create: jest.fn(async () => ({})) },
      // Overridden per-test (below) to close over the actual stub object — this default is
      // never exercised, just here to satisfy the type checker without an implicit-`this` error.
      $transaction: jest.fn(async (fn: any) => fn(null)),
    } as any;
  }

  const jwt = { signAsync: jest.fn(async () => 'signed.jwt.token') } as any;
  const config = { get: jest.fn((_key: string, def: unknown) => def) } as any;
  const notifications = { send: jest.fn(async () => {}), buildLink: jest.fn(() => 'http://link') } as any;
  const logger = { setContext: jest.fn(), error: jest.fn() } as any;
  const mfaService = { isEnabled: jest.fn(async () => false) } as any;

  it('still returns tokens (does not reject/500) when eventEmitter.emitAsync("company.created", ...) rejects', async () => {
    const prisma = makeSignupPrismaStub();
    // `$transaction`'s mock above calls `fn(this)` with the *describe block*, not `prisma` —
    // fix up so the transaction callback gets the same stub object signup's `tx.*` calls need.
    prisma.$transaction = jest.fn(async (fn: any) => fn(prisma));

    const eventEmitter = { emit: jest.fn(), emitAsync: jest.fn().mockRejectedValue(new Error('listener blew up')) } as any;
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter, logger, mfaService);

    const result = await service.signup('owner@example.com', 'password-123456', 'Acme Co');

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.user.email).toBe('owner@example.com');
    expect(eventEmitter.emitAsync).toHaveBeenCalledWith('company.created', expect.objectContaining({ companyId: 'company-1' }));
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'company-1' }),
      expect.stringContaining('company.created listener(s) failed'),
    );
  });
});

describe('AuthService — MFA two-step login (TDD §6.8, implements FDD §7.1)', () => {
  const PASSWORD = 'correct-password-123';

  function makeLoginPrismaStub(passwordHash: string) {
    return {
      user: {
        findUnique: jest.fn(async ({ where }: any) => (where.email === 'owner@example.com' ? { id: 'user-1', email: 'owner@example.com', passwordHash, isPlatformAdmin: false } : null)),
        findUniqueOrThrow: jest.fn(async ({ where }: any) => ({ id: where.id, email: 'owner@example.com', passwordHash, isPlatformAdmin: false, emailVerifiedAt: null, createdAt: new Date() })),
      },
      companyMembership: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
      },
      restaurantManager: { findMany: jest.fn(async () => []) },
      refreshToken: { create: jest.fn(async () => undefined) },
      // See the matching comment in `makePrismaStub` above — `bootstrapLookup()` batches this
      // alongside the actual read into one `$transaction([...])` array.
      $executeRaw: jest.fn(() => Promise.resolve(0)),
      $transaction: jest.fn(async (arg: any) => Promise.all(arg)),
    } as any;
  }

  // Minimal JWT double: `signAsync` serializes its payload so `verifyAsync` (used by
  // `completeMfaChallenge`) can decode exactly what `signMfaChallengeToken` minted, without
  // depending on a real `@nestjs/jwt` instance or its signing secret.
  function makeJwtStub() {
    return {
      signAsync: jest.fn(async (payload: unknown) => JSON.stringify(payload)),
      verifyAsync: jest.fn(async (token: string) => JSON.parse(token)),
    } as any;
  }

  const config = { get: jest.fn((_key: string, def: unknown) => def) } as any;
  const notifications = { send: jest.fn(), buildLink: jest.fn(() => 'http://link') } as any;
  const eventEmitter = { emit: jest.fn(), emitAsync: jest.fn(async () => []) } as any;
  const logger = { setContext: jest.fn(), error: jest.fn() } as any;

  it('login() with MFA disabled returns full session tokens directly (unchanged pre-MFA behavior)', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = { isEnabled: jest.fn(async () => false) } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    const result = await service.login('owner@example.com', PASSWORD);

    expect(result.mfaRequired).toBe(false);
    expect((result as any).accessToken).toBeTruthy();
    expect(prisma.refreshToken.create).toHaveBeenCalled();
  });

  it('login() with MFA enabled returns only a challenge token — no access/refresh tokens issued', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = { isEnabled: jest.fn(async () => true) } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    const result = await service.login('owner@example.com', PASSWORD);

    expect(result).toEqual({ mfaRequired: true, mfaChallengeToken: expect.any(String) });
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('login() still rejects an incorrect password before ever consulting MfaService', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = { isEnabled: jest.fn(async () => true) } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    await expect(service.login('owner@example.com', 'wrong-password')).rejects.toThrow(UnauthorizedException);
    expect(mfaService.isEnabled).not.toHaveBeenCalled();
  });

  it('completeMfaChallenge() issues full session tokens once MfaService confirms a valid code', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = {
      isEnabled: jest.fn(async () => true),
      verifyEnabledCode: jest.fn(async () => ({ valid: true, usedRecoveryCode: false })),
    } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    const loginResult = await service.login('owner@example.com', PASSWORD);
    expect(loginResult.mfaRequired).toBe(true);

    const result = await service.completeMfaChallenge((loginResult as any).mfaChallengeToken, '123456');

    expect(result.accessToken).toBeTruthy();
    expect(mfaService.verifyEnabledCode).toHaveBeenCalledWith('user-1', '123456');
    expect(prisma.refreshToken.create).toHaveBeenCalled();
  });

  it('completeMfaChallenge() rejects an invalid TOTP/recovery code without issuing tokens', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = {
      isEnabled: jest.fn(async () => true),
      verifyEnabledCode: jest.fn(async () => ({ valid: false, usedRecoveryCode: false })),
    } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    const loginResult = await service.login('owner@example.com', PASSWORD);

    await expect(service.completeMfaChallenge((loginResult as any).mfaChallengeToken, '000000')).rejects.toThrow(UnauthorizedException);
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('completeMfaChallenge() rejects a token not minted for the MFA-challenge purpose', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const prisma = makeLoginPrismaStub(passwordHash);
    const mfaService = { isEnabled: jest.fn(async () => true), verifyEnabledCode: jest.fn() } as any;
    const service = new AuthService(prisma, makeJwtStub(), config, notifications, eventEmitter, logger, mfaService);

    const unrelatedToken = JSON.stringify({ sub: 'user-1', purpose: 'access-token' });
    await expect(service.completeMfaChallenge(unrelatedToken, '123456')).rejects.toThrow(UnauthorizedException);
    expect(mfaService.verifyEnabledCode).not.toHaveBeenCalled();
  });
});
