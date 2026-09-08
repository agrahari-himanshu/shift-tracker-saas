import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PayrollPoliciesService } from './payroll-policies.service';

const baseDto = {
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
};

function makePrismaStub(initial: any[] = []) {
  const rows = [...initial];
  return {
    payrollAdjustmentPolicy: {
      findFirst: jest.fn(async ({ where }: any) => {
        return (
          rows.find((r) => {
            if (where.scope && r.scope !== where.scope) return false;
            if (where.companyId && r.companyId !== where.companyId) return false;
            if ('restaurantId' in where && r.restaurantId !== where.restaurantId) return false;
            return true;
          }) ?? null
        );
      }),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `id-${rows.length + 1}`, ...data };
        rows.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = rows.find((r) => r.id === where.id);
        Object.assign(row, data);
        return row;
      }),
    },
    __rows: rows,
  };
}

describe('PayrollPoliciesService (TDD §8.2 — CRUD/settings only, no calculation logic)', () => {
  it('getCompanyPolicy 404s when no COMPANY-scope policy exists yet', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPoliciesService(prisma as any);
    await expect(service.getCompanyPolicy('company-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('upsertCompanyPolicy creates a new COMPANY-scope row with restaurantId null', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPoliciesService(prisma as any);

    const created = await service.upsertCompanyPolicy('company-1', baseDto);
    expect(created.scope).toBe('COMPANY');
    expect(created.companyId).toBe('company-1');
    expect(created.restaurantId).toBeNull();
    expect(created.roundingIncrementMinutes).toBe(15);
  });

  it('upsertCompanyPolicy updates the existing row in place rather than creating a second one', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPoliciesService(prisma as any);

    await service.upsertCompanyPolicy('company-1', baseDto);
    await service.upsertCompanyPolicy('company-1', { ...baseDto, roundingIncrementMinutes: 30 });

    expect(prisma.__rows).toHaveLength(1);
    expect(prisma.__rows[0].roundingIncrementMinutes).toBe(30);
  });

  it('upsertRestaurantPolicy scopes independently of the company policy (restaurant overrides entirely, never merged)', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPoliciesService(prisma as any);

    await service.upsertCompanyPolicy('company-1', baseDto);
    const restaurantPolicy = await service.upsertRestaurantPolicy('company-1', 'restaurant-1', {
      ...baseDto,
      roundingDirection: 'UP',
      autoDeductBreakThresholdMinutes: null,
    });

    expect(restaurantPolicy.scope).toBe('RESTAURANT');
    expect(restaurantPolicy.restaurantId).toBe('restaurant-1');
    expect(restaurantPolicy.autoDeductBreakThresholdMinutes).toBeNull();
    expect(prisma.__rows).toHaveLength(2);
  });

  it('getRestaurantPolicy 404s when only a COMPANY-scope policy exists (no fallback at this layer)', async () => {
    const prisma = makePrismaStub();
    const service = new PayrollPoliciesService(prisma as any);
    await service.upsertCompanyPolicy('company-1', baseDto);

    await expect(service.getRestaurantPolicy('company-1', 'restaurant-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('falls back to an update if create races into the partial unique index (P2002)', async () => {
    const prisma = makePrismaStub();
    const winner = { id: 'winner-id', companyId: 'company-1', scope: 'COMPANY', restaurantId: null, ...baseDto };
    prisma.payrollAdjustmentPolicy.create = jest.fn(async (_args: any) => {
      // Simulate: another request created the row between our findFirst and our create.
      prisma.__rows.push(winner);
      throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' });
    });
    const service = new PayrollPoliciesService(prisma as any);

    const result = await service.upsertCompanyPolicy('company-1', { ...baseDto, roundingIncrementMinutes: 45 });
    expect(result.id).toBe('winner-id');
    expect(result.roundingIncrementMinutes).toBe(45);
    expect(prisma.__rows).toHaveLength(1);
  });
});
