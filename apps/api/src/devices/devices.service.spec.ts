import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  EnrollmentCodeInvalidException,
  EnrollmentCodeExpiredException,
  EnrollmentCodeAlreadyConsumedException,
  DeviceRevokedException,
  InvalidDeviceTokenException,
  CompanySuspendedException,
} from '@shift-tracker/exceptions';
import { Prisma } from '@prisma/client';
import { DevicesService } from './devices.service';

function makeJwtStub() {
  return {
    sign: jest.fn((payload: unknown) => `signed:${JSON.stringify(payload)}`),
    verify: jest.fn((token: string) => {
      if (!token.startsWith('signed:')) throw new Error('bad signature');
      return JSON.parse(token.slice('signed:'.length));
    }),
  };
}

function makeConfigStub(secret = 'test-device-secret') {
  return { get: jest.fn((_key: string, fallback?: string) => secret ?? fallback) };
}

function makeFeatureFlagStub(enabled = true) {
  return { isEnabled: jest.fn(async () => enabled) };
}

function makeEventEmitterStub() {
  return { emit: jest.fn() };
}

describe('DevicesService.generateEnrollmentCode (TDD §9 step 1)', () => {
  it('creates a 10-minute single-use code scoped to the caller-resolved company/restaurant', async () => {
    const create = jest.fn(async ({ data }: any) => ({ id: 'code-1', ...data }));
    const prisma = { deviceEnrollmentCode: { create } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const before = Date.now();
    const result = await service.generateEnrollmentCode('company-1', 'restaurant-1');

    expect(create).toHaveBeenCalledTimes(1);
    expect(result.companyId).toBe('company-1');
    expect(result.restaurantId).toBe('restaurant-1');
    expect(result.code).toMatch(/^\d{6}$/);
    const ttlMs = result.expiresAt.getTime() - before;
    expect(ttlMs).toBeGreaterThan(9 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(10 * 60 * 1000 + 1000);
  });

  it('retries with a fresh code on a unique-constraint collision (P2002) rather than surfacing a raw DB error', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('unique violation', {
      code: 'P2002',
      clientVersion: 'test',
    });
    let calls = 0;
    const create = jest.fn(async ({ data }: any) => {
      calls++;
      if (calls === 1) throw conflict;
      return { id: 'code-2', ...data };
    });
    const prisma = { deviceEnrollmentCode: { create } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const result = await service.generateEnrollmentCode('company-1', 'restaurant-1');
    expect(create).toHaveBeenCalledTimes(2);
    expect(result.id).toBe('code-2');
  });
});

describe('DevicesService.redeemEnrollmentCode (TDD §9 step 2, FDD §7.3)', () => {
  // `bootstrapLookup()` (apps/api/src/common/prisma/bootstrap-lookup.ts) runs
  // `prisma.$transaction([prisma.$executeRaw\`SELECT set_config(...)\`, buildQuery()])` — the
  // array form, not the callback form — so the stub's `$transaction` must handle both: the
  // array form used by the bootstrap lookup itself, and the callback form used by
  // `redeemEnrollmentCode`'s own code-consumption + Device-creation transaction below.
  function makePrismaStub(opts: {
    row?: {
      id: string;
      restaurantId: string;
      companyId: string;
      consumedAt: Date | null;
      expiresAt: Date;
      restaurantName?: string;
    } | null;
    companyStatus?: string;
    updatedRows?: number;
  }) {
    const executeRawInTx = jest.fn(async (strings: any) => {
      const sql = Array.isArray(strings) ? strings.join('') : String(strings);
      if (sql.includes('UPDATE "DeviceEnrollmentCode"')) return opts.updatedRows ?? 1;
      return 1;
    });
    const row = opts.row
      ? { ...opts.row, restaurant: { name: opts.row.restaurantName ?? 'Roundhay' } }
      : null;
    return {
      $executeRaw: jest.fn(async () => 1),
      deviceEnrollmentCode: {
        findFirst: jest.fn(async () => row),
      },
      company: {
        findUniqueOrThrow: jest.fn(async () => ({ id: opts.row?.companyId, status: opts.companyStatus ?? 'ACTIVE' })),
      },
      $transaction: jest.fn(async (arg: any) => {
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        return arg({ $executeRaw: executeRawInTx });
      }),
    };
  }

  const activeUnconsumedRow = {
    id: 'code-row-1',
    restaurantId: 'restaurant-1',
    companyId: 'company-1',
    consumedAt: null,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    restaurantName: 'Roundhay',
  };

  it('throws EnrollmentCodeInvalidException when no code matches', async () => {
    const prisma = makePrismaStub({ row: null });
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('000000')).rejects.toThrow(EnrollmentCodeInvalidException);
  });

  it('throws EnrollmentCodeAlreadyConsumedException when the pre-check finds consumedAt already set', async () => {
    const prisma = makePrismaStub({ row: { ...activeUnconsumedRow, consumedAt: new Date() } });
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('123456')).rejects.toThrow(EnrollmentCodeAlreadyConsumedException);
  });

  it('throws EnrollmentCodeExpiredException for a real but expired code', async () => {
    const prisma = makePrismaStub({ row: { ...activeUnconsumedRow, expiresAt: new Date(Date.now() - 1000) } });
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('123456')).rejects.toThrow(EnrollmentCodeExpiredException);
  });

  it('throws CompanySuspendedException for a code belonging to a suspended company', async () => {
    const prisma = makePrismaStub({ row: activeUnconsumedRow, companyStatus: 'SUSPENDED' });
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('123456')).rejects.toThrow(CompanySuspendedException);
  });

  it('throws (403) when DEVICE_AUTH_TOKENS is not enabled for the code’s company — via FeatureFlagService, never inline', async () => {
    const prisma = makePrismaStub({ row: activeUnconsumedRow });
    const featureFlags = makeFeatureFlagStub(false);
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, featureFlags as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('123456')).rejects.toThrow(ForbiddenException);
    expect(featureFlags.isEnabled).toHaveBeenCalledWith('company-1', 'DEVICE_AUTH_TOKENS');
  });

  it('throws EnrollmentCodeAlreadyConsumedException when the optimistic UPDATE affects zero rows (lost the race)', async () => {
    const prisma = makePrismaStub({ row: activeUnconsumedRow, updatedRows: 0 });
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.redeemEnrollmentCode('123456')).rejects.toThrow(EnrollmentCodeAlreadyConsumedException);
  });

  it('creates a Device, consumes the code, and returns a signed device token on success', async () => {
    const prisma = makePrismaStub({ row: activeUnconsumedRow });
    const jwt = makeJwtStub();
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const result = await service.redeemEnrollmentCode('123456');

    expect(result.companyId).toBe('company-1');
    expect(result.restaurantId).toBe('restaurant-1');
    expect(result.restaurantName).toBe('Roundhay');
    expect(result.id).toBeDefined();
    expect(result.deviceToken).toMatch(/^signed:/);
    const payload = JSON.parse(result.deviceToken.replace('signed:', ''));
    expect(payload).toEqual({ deviceId: result.id, restaurantId: 'restaurant-1', jti: expect.any(String) });
    // TDD §9: device tokens carry no expiry claim.
    expect(jwt.sign).toHaveBeenCalledWith(expect.anything(), expect.not.objectContaining({ expiresIn: expect.anything() }));
  });
});

describe('DevicesService.verifyDeviceToken (TDD §9/FDD §7.3 step 4)', () => {
  it('throws InvalidDeviceTokenException for a token that fails signature verification', async () => {
    const prisma = { $queryRaw: jest.fn() };
    const jwt = { verify: jest.fn(() => { throw new Error('bad sig'); }) };
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.verifyDeviceToken('garbage')).rejects.toThrow(InvalidDeviceTokenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('throws InvalidDeviceTokenException when the signature is valid but no matching Device row exists', async () => {
    const prisma = { $queryRaw: jest.fn(async () => []) };
    const jwt = { verify: jest.fn(() => ({ deviceId: 'd1', restaurantId: 'r1', jti: 'jti-1' })) };
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.verifyDeviceToken('tok')).rejects.toThrow(InvalidDeviceTokenException);
  });

  it('throws DeviceRevokedException when signature+jti match but the device is revoked — signature alone is never sufficient', async () => {
    const prisma = {
      $queryRaw: jest.fn(async () => [
        { id: 'd1', restaurantId: 'r1', companyId: 'c1', currentTokenId: 'jti-1', revokedAt: new Date() },
      ]),
    };
    const jwt = { verify: jest.fn(() => ({ deviceId: 'd1', restaurantId: 'r1', jti: 'jti-1' })) };
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.verifyDeviceToken('tok')).rejects.toThrow(DeviceRevokedException);
  });

  it('throws InvalidDeviceTokenException for a stale jti (rotated by re-enrollment)', async () => {
    const prisma = {
      $queryRaw: jest.fn(async () => [
        { id: 'd1', restaurantId: 'r1', companyId: 'c1', currentTokenId: 'jti-NEW', revokedAt: null },
      ]),
    };
    const jwt = { verify: jest.fn(() => ({ deviceId: 'd1', restaurantId: 'r1', jti: 'jti-OLD' })) };
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.verifyDeviceToken('tok')).rejects.toThrow(InvalidDeviceTokenException);
  });

  it('returns the verified device for a valid, non-revoked, matching-jti token', async () => {
    const prisma = {
      $queryRaw: jest.fn(async () => [
        { id: 'd1', restaurantId: 'r1', companyId: 'c1', currentTokenId: 'jti-1', revokedAt: null },
      ]),
    };
    const jwt = { verify: jest.fn(() => ({ deviceId: 'd1', restaurantId: 'r1', jti: 'jti-1' })) };
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.verifyDeviceToken('tok')).resolves.toEqual({ id: 'd1', restaurantId: 'r1', companyId: 'c1' });
  });
});

describe('DevicesService.revokeDevice (TDD §9/FDD §7.3 step 4 — symmetric revoke path)', () => {
  it('404s (not 403) for a device belonging to another company (disclosure rule)', async () => {
    const prisma = {
      device: {
        findUnique: jest.fn(async () => ({ id: 'd1', companyId: 'other-company' })),
        update: jest.fn(),
      },
    };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.revokeDevice('company-1', 'd1')).rejects.toThrow(NotFoundException);
    expect(prisma.device.update).not.toHaveBeenCalled();
  });

  it('404s for a device id that does not exist at all', async () => {
    const prisma = { device: { findUnique: jest.fn(async () => null), update: jest.fn() } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.revokeDevice('company-1', 'missing')).rejects.toThrow(NotFoundException);
  });

  it('sets revokedAt for a device that belongs to the caller’s company', async () => {
    const revokedAt = new Date();
    const prisma = {
      device: {
        findUnique: jest.fn(async () => ({ id: 'd1', companyId: 'company-1' })),
        update: jest.fn(async () => ({ id: 'd1', companyId: 'company-1', revokedAt })),
      },
    };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const result = await service.revokeDevice('company-1', 'd1');
    expect(result.revokedAt).toBe(revokedAt);
    expect(prisma.device.update).toHaveBeenCalledWith({ where: { id: 'd1' }, data: { revokedAt: expect.any(Date) } });
  });
});

describe('DevicesService.getById (shared lookup for revoke + restaurant-scoped access checks)', () => {
  it('404s (not 403) for a device belonging to another company (disclosure rule)', async () => {
    const prisma = { device: { findUnique: jest.fn(async () => ({ id: 'd1', companyId: 'other-company' })) } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.getById('company-1', 'd1')).rejects.toThrow(NotFoundException);
  });

  it('404s for a device id that does not exist at all', async () => {
    const prisma = { device: { findUnique: jest.fn(async () => null) } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.getById('company-1', 'missing')).rejects.toThrow(NotFoundException);
  });

  it('returns the device row (including restaurantId) for a same-company device', async () => {
    const device = { id: 'd1', companyId: 'company-1', restaurantId: 'restaurant-1' };
    const prisma = { device: { findUnique: jest.fn(async () => device) } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.getById('company-1', 'd1')).resolves.toEqual(device);
  });
});

describe('DevicesService.listByRestaurant', () => {
  it('lists devices scoped to the given restaurant, newest first', async () => {
    const findMany = jest.fn(async () => [{ id: 'd2' }, { id: 'd1' }]);
    const prisma = { device: { findMany } };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const result = await service.listByRestaurant('restaurant-1');

    expect(findMany).toHaveBeenCalledWith({ where: { restaurantId: 'restaurant-1' }, orderBy: { createdAt: 'desc' } });
    expect(result).toEqual([{ id: 'd2' }, { id: 'd1' }]);
  });
});

describe('DevicesService.mintDeviceToken', () => {
  it('signs a token for an already-persisted device, looked up by id', async () => {
    const prisma = {
      $queryRaw: jest.fn(async () => [
        { id: 'd1', restaurantId: 'r1', companyId: 'c1', currentTokenId: 'jti-1', revokedAt: null },
      ]),
    };
    const jwt = makeJwtStub();
    const service = new DevicesService(prisma as any, jwt as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    const token = await service.mintDeviceToken('d1');
    expect(token).toMatch(/^signed:/);
    expect(JSON.parse(token.replace('signed:', ''))).toEqual({ deviceId: 'd1', restaurantId: 'r1', jti: 'jti-1' });
  });

  it('throws InvalidDeviceTokenException for an unknown device id', async () => {
    const prisma = { $queryRaw: jest.fn(async () => []) };
    const service = new DevicesService(prisma as any, makeJwtStub() as any, makeConfigStub() as any, makeFeatureFlagStub() as any, makeEventEmitterStub() as any);

    await expect(service.mintDeviceToken('missing')).rejects.toThrow(InvalidDeviceTokenException);
  });
});
