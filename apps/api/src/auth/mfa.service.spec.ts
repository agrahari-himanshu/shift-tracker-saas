import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { authenticator } from 'otplib';
import { MfaService } from './mfa.service';
import { decryptMfaSecret, encryptMfaSecret, parseMfaEncryptionKey } from './mfa-encryption.util';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function makeAuditLogStub() {
  return { record: jest.fn(async () => undefined) } as any;
}

function makeConfigStub() {
  return { get: jest.fn((_key: string, def: unknown) => (_key === 'MFA_ENCRYPTION_KEY' ? TEST_KEY_HEX : def)) } as any;
}

interface StubUserMfaRow {
  id: string;
  userId: string;
  secretEncrypted: string;
  enabledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StubRecoveryCodeRow {
  id: string;
  userMfaId: string;
  codeHash: string;
  consumedAt: Date | null;
  createdAt: Date;
}

function makePrismaStub(opts: { users?: Array<{ id: string; passwordHash: string }>; userMfas?: StubUserMfaRow[]; recoveryCodes?: StubRecoveryCodeRow[] }) {
  const users = opts.users ?? [];
  const userMfas = opts.userMfas ?? [];
  const recoveryCodes = opts.recoveryCodes ?? [];
  let idCounter = 0;
  const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

  const userMfaDelegate = {
    findUnique: jest.fn(async ({ where, include }: any) => {
      const row = userMfas.find((m) => (where.userId ? m.userId === where.userId : m.id === where.id));
      if (!row) return null;
      if (include?.recoveryCodes) {
        return { ...row, recoveryCodes: recoveryCodes.filter((c) => c.userMfaId === row.id) };
      }
      return row;
    }),
    upsert: jest.fn(async ({ where, create, update }: any) => {
      const existingIdx = userMfas.findIndex((m) => m.userId === where.userId);
      if (existingIdx === -1) {
        const row: StubUserMfaRow = { id: nextId('mfa'), enabledAt: null, createdAt: new Date(), updatedAt: new Date(), ...create };
        userMfas.push(row);
        return row;
      }
      Object.assign(userMfas[existingIdx], update, { updatedAt: new Date() });
      return userMfas[existingIdx];
    }),
    update: jest.fn(async ({ where, data }: any) => {
      const row = userMfas.find((m) => m.id === where.id);
      if (!row) throw new Error('userMfa not found');
      Object.assign(row, data);
      return row;
    }),
    delete: jest.fn(async ({ where }: any) => {
      const idx = userMfas.findIndex((m) => m.id === where.id);
      const [removed] = userMfas.splice(idx, 1);
      return removed;
    }),
  };

  const recoveryCodeDelegate = {
    create: jest.fn(async ({ data }: any) => {
      const row: StubRecoveryCodeRow = { id: nextId('rc'), consumedAt: null, createdAt: new Date(), ...data };
      recoveryCodes.push(row);
      return row;
    }),
    update: jest.fn(async ({ where, data }: any) => {
      const row = recoveryCodes.find((c) => c.id === where.id);
      if (!row) throw new Error('recoveryCode not found');
      Object.assign(row, data);
      return row;
    }),
    // Mirrors the real optimistic-conditional-update shape `MfaService.verifyEnabledCode` uses
    // (`WHERE id = ... AND consumedAt IS NULL`) — `count` is 0 if another "concurrent" call
    // already consumed the row between this stub's read and this update, exactly like a real
    // `UPDATE ... WHERE consumedAt IS NULL` racing against a concurrent transaction would.
    updateMany: jest.fn(async ({ where, data }: any) => {
      const row = recoveryCodes.find((c) => c.id === where.id && (where.consumedAt === undefined || c.consumedAt === where.consumedAt));
      if (!row) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    }),
    deleteMany: jest.fn(async ({ where }: any) => {
      const before = recoveryCodes.length;
      for (let i = recoveryCodes.length - 1; i >= 0; i--) {
        if (recoveryCodes[i].userMfaId === where.userMfaId) recoveryCodes.splice(i, 1);
      }
      return { count: before - recoveryCodes.length };
    }),
  };

  return {
    userMfa: userMfaDelegate,
    recoveryCode: recoveryCodeDelegate,
    user: {
      findUniqueOrThrow: jest.fn(async ({ where }: any) => {
        const u = users.find((x) => x.id === where.id);
        if (!u) throw new Error('not found');
        return u;
      }),
    },
    companyMembership: {
      findFirst: jest.fn(async () => null),
    },
    // Array-form `$transaction`: every element here is already an invoked (executing) Promise
    // from the delegate stubs above (matching this test double's simplification — real Prisma
    // defers execution until `$transaction` runs the batch, but the end state under test is the
    // same either way).
    $transaction: jest.fn(async (arg: any) => (typeof arg === 'function' ? arg({} as any) : Promise.all(arg))),
  } as any;
}

describe('MfaService (TDD §6.8, implements FDD §7.1)', () => {
  beforeAll(() => {
    authenticator.options = { window: 1 };
  });

  describe('enroll', () => {
    it('stores a genuinely encrypted secret (not the plaintext) and returns secret + otpauthUri', async () => {
      const prisma = makePrismaStub({});
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());

      const result = await service.enroll('user-1', 'owner@example.com');

      expect(result.secret).toBeTruthy();
      expect(result.otpauthUri).toContain('otpauth://totp/');
      expect(result.otpauthUri).toContain('owner%40example.com');

      const stored = prisma.userMfa.upsert.mock.results[0].value;
      const storedRow = await stored;
      expect(storedRow.secretEncrypted).not.toBe(result.secret);
      expect(decryptMfaSecret(storedRow.secretEncrypted, parseMfaEncryptionKey(TEST_KEY_HEX))).toBe(result.secret);
      expect(storedRow.enabledAt).toBeNull();
    });

    it('rejects (409) re-enrolling an already-enabled account', async () => {
      const prisma = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted: 'x', enabledAt: new Date(), createdAt: new Date(), updatedAt: new Date() }],
      });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());

      await expect(service.enroll('user-1', 'owner@example.com')).rejects.toThrow(ConflictException);
    });
  });

  describe('confirmEnrollment', () => {
    it('confirms with a valid TOTP code: sets enabledAt and issues 10 bcrypt-hashed recovery codes', async () => {
      const secret = authenticator.generateSecret();
      const key = parseMfaEncryptionKey(TEST_KEY_HEX);
      const secretEncrypted = encryptMfaSecret(secret, key);
      const prisma = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted, enabledAt: null, createdAt: new Date(), updatedAt: new Date() }],
      });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());

      const code = authenticator.generate(secret);
      const result = await service.confirmEnrollment('user-1', code);

      expect(result.recoveryCodes).toHaveLength(10);
      expect(new Set(result.recoveryCodes).size).toBe(10); // all distinct
      expect(result.enabledAt).toBeInstanceOf(Date);
      expect(prisma.userMfa.update).toHaveBeenCalledWith({ where: { id: 'mfa-1' }, data: { enabledAt: result.enabledAt } });
      expect(prisma.recoveryCode.create).toHaveBeenCalledTimes(10);

      // Recovery codes are bcrypt-hashed at rest, never stored in the clear — every returned
      // plaintext code matches exactly one persisted hash, and no hash equals its plaintext.
      const createCalls = prisma.recoveryCode.create.mock.calls as Array<[{ data: { codeHash: string } }]>;
      for (const [{ data }] of createCalls) {
        expect(result.recoveryCodes).not.toContain(data.codeHash);
      }
      for (const raw of result.recoveryCodes) {
        const matchFlags = await Promise.all(createCalls.map(([{ data }]) => bcrypt.compare(raw, data.codeHash)));
        expect(matchFlags.filter(Boolean)).toHaveLength(1);
      }
    });

    it('rejects an invalid TOTP code with 401 and does not enable MFA', async () => {
      const secret = authenticator.generateSecret();
      const key = parseMfaEncryptionKey(TEST_KEY_HEX);
      const secretEncrypted = encryptMfaSecret(secret, key);
      const prisma = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted, enabledAt: null, createdAt: new Date(), updatedAt: new Date() }],
      });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());

      await expect(service.confirmEnrollment('user-1', '000000')).rejects.toThrow(UnauthorizedException);
      expect(prisma.userMfa.update).not.toHaveBeenCalled();
    });

    it('rejects when there is no pending enrollment', async () => {
      const prisma = makePrismaStub({});
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());
      await expect(service.confirmEnrollment('user-1', '123456')).rejects.toThrow(ConflictException);
    });
  });

  describe('verifyEnabledCode — recovery codes are single-use', () => {
    async function setupEnabledAccount() {
      const secret = authenticator.generateSecret();
      const key = parseMfaEncryptionKey(TEST_KEY_HEX);
      const secretEncrypted = encryptMfaSecret(secret, key);
      const rawRecoveryCode = 'ABCDE-12345';
      const codeHash = await bcrypt.hash(rawRecoveryCode, 4); // low cost for fast tests
      const prisma = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted, enabledAt: new Date(), createdAt: new Date(), updatedAt: new Date() }],
        recoveryCodes: [{ id: 'rc-1', userMfaId: 'mfa-1', codeHash, consumedAt: null, createdAt: new Date() }],
      });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());
      return { service, prisma, secret, rawRecoveryCode };
    }

    it('accepts a valid TOTP code without touching any recovery code', async () => {
      const { service, prisma, secret } = await setupEnabledAccount();
      const code = authenticator.generate(secret);

      const result = await service.verifyEnabledCode('user-1', code);

      expect(result).toEqual({ valid: true, usedRecoveryCode: false });
      expect(prisma.recoveryCode.updateMany).not.toHaveBeenCalled();
    });

    it('accepts a valid unconsumed recovery code and marks it consumed exactly once', async () => {
      const { service, prisma, rawRecoveryCode } = await setupEnabledAccount();

      const first = await service.verifyEnabledCode('user-1', rawRecoveryCode);
      expect(first).toEqual({ valid: true, usedRecoveryCode: true });
      expect(prisma.recoveryCode.updateMany).toHaveBeenCalledWith({
        where: { id: 'rc-1', consumedAt: null },
        data: { consumedAt: expect.any(Date) },
      });

      // Second attempt with the SAME recovery code must fail — single-use.
      const second = await service.verifyEnabledCode('user-1', rawRecoveryCode);
      expect(second).toEqual({ valid: false, usedRecoveryCode: false });
    });

    it('rejects an invalid code (neither a valid TOTP nor an unconsumed recovery code)', async () => {
      const { service } = await setupEnabledAccount();
      const result = await service.verifyEnabledCode('user-1', '999999');
      expect(result).toEqual({ valid: false, usedRecoveryCode: false });
    });

    it('returns invalid for a disabled/nonexistent UserMfa', async () => {
      const prisma = makePrismaStub({});
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());
      const result = await service.verifyEnabledCode('user-1', '123456');
      expect(result).toEqual({ valid: false, usedRecoveryCode: false });
    });

    it('TOCTOU race: two concurrent presentations of the SAME recovery code must not both succeed', async () => {
      // Regression test for the double-consumption bug the optimistic `updateMany({ where:
      // { id, consumedAt: null } })` guard closes: an earlier version of this method did a
      // plain `findUnique` then an unconditional `update` by id, so two concurrent callers
      // could both observe `consumedAt: null` and both be told the code was valid.
      const { service, prisma, rawRecoveryCode } = await setupEnabledAccount();

      // Simulate genuine concurrency: both calls' `bcrypt.compare` + `updateMany` race, but the
      // stub's `updateMany` re-checks `consumedAt: null` against the shared in-memory row at
      // the moment each call actually runs it — exactly like two concurrent Postgres
      // transactions racing on `WHERE consumedAt IS NULL` would, only one `UPDATE` affects a row.
      const [first, second] = await Promise.all([
        service.verifyEnabledCode('user-1', rawRecoveryCode),
        service.verifyEnabledCode('user-1', rawRecoveryCode),
      ]);

      const outcomes = [first, second];
      const successes = outcomes.filter((r) => r.valid && r.usedRecoveryCode);
      const failures = outcomes.filter((r) => !r.valid);

      // Exactly one of the two concurrent presentations wins; the other is rejected as invalid
      // — never both succeeding (double-consumption) and never both failing (the code WAS
      // valid and unconsumed at the start of this race).
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(prisma.recoveryCode.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  describe('disable — requires password AND a valid TOTP/recovery code (TDD §6.8 symmetric revoke)', () => {
    async function setupEnabledAccountWithPassword() {
      const secret = authenticator.generateSecret();
      const key = parseMfaEncryptionKey(TEST_KEY_HEX);
      const secretEncrypted = encryptMfaSecret(secret, key);
      const passwordHash = await bcrypt.hash('correct-password', 4);
      const prisma = makePrismaStub({
        users: [{ id: 'user-1', passwordHash }],
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted, enabledAt: new Date(), createdAt: new Date(), updatedAt: new Date() }],
      });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());
      return { service, prisma, secret };
    }

    it('rejects an incorrect password even with a valid TOTP code', async () => {
      const { service, secret } = await setupEnabledAccountWithPassword();
      const code = authenticator.generate(secret);
      await expect(service.disable('user-1', 'wrong-password', code)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an invalid code even with the correct password', async () => {
      const { service } = await setupEnabledAccountWithPassword();
      await expect(service.disable('user-1', 'correct-password', '000000')).rejects.toThrow(UnauthorizedException);
    });

    it('removes the UserMfa row (and recovery codes) on success — a bare toggle is never enough', async () => {
      const { service, prisma, secret } = await setupEnabledAccountWithPassword();
      const code = authenticator.generate(secret);

      await service.disable('user-1', 'correct-password', code);

      expect(prisma.userMfa.delete).toHaveBeenCalledWith({ where: { id: 'mfa-1' } });
      expect(prisma.recoveryCode.deleteMany).toHaveBeenCalledWith({ where: { userMfaId: 'mfa-1' } });
    });

    it('rejects disabling when MFA is not enabled', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      const prisma = makePrismaStub({ users: [{ id: 'user-1', passwordHash }] });
      const service = new MfaService(prisma, makeConfigStub(), makeAuditLogStub());
      await expect(service.disable('user-1', 'correct-password', '123456')).rejects.toThrow(ConflictException);
    });
  });

  describe('isEnabled', () => {
    it('is false with no UserMfa row, false while pending (enabledAt null), true once enabled', async () => {
      const prismaNone = makePrismaStub({});
      expect(await new MfaService(prismaNone, makeConfigStub(), makeAuditLogStub()).isEnabled('user-1')).toBe(false);

      const prismaPending = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted: 'x', enabledAt: null, createdAt: new Date(), updatedAt: new Date() }],
      });
      expect(await new MfaService(prismaPending, makeConfigStub(), makeAuditLogStub()).isEnabled('user-1')).toBe(false);

      const prismaEnabled = makePrismaStub({
        userMfas: [{ id: 'mfa-1', userId: 'user-1', secretEncrypted: 'x', enabledAt: new Date(), createdAt: new Date(), updatedAt: new Date() }],
      });
      expect(await new MfaService(prismaEnabled, makeConfigStub(), makeAuditLogStub()).isEnabled('user-1')).toBe(true);
    });
  });
});
