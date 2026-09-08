import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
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
  const eventEmitter = { emit: jest.fn() } as any;

  it('rotates on use: old token becomes revoked, a new one is issued', async () => {
    const rawOld = 'raw-old-token';
    const tokens = [{ id: 't1', userId: 'u1', tokenHash: hashToken(rawOld), revokedAt: null, expiresAt: new Date(Date.now() + 1000) }];
    const prisma = makePrismaStub(tokens);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter);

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
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter);

    await expect(service.refresh(rawRevoked)).rejects.toThrow(UnauthorizedException);
    // The whole family (every non-revoked token for that user) is now revoked too.
    expect(tokens.find((t) => t.id === 't2')!.revokedAt).not.toBeNull();
  });

  it('an unknown token is rejected with 401', async () => {
    const prisma = makePrismaStub([]);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter);
    await expect(service.refresh('never-issued')).rejects.toThrow(UnauthorizedException);
  });

  it('an expired (but not revoked) token is rejected with 401', async () => {
    const rawExpired = 'raw-expired';
    const tokens = [{ id: 't1', userId: 'u1', tokenHash: hashToken(rawExpired), revokedAt: null, expiresAt: new Date(Date.now() - 1000) }];
    const prisma = makePrismaStub(tokens);
    const service = new AuthService(prisma, jwt, config, notifications, eventEmitter);
    await expect(service.refresh(rawExpired)).rejects.toThrow(UnauthorizedException);
  });
});
