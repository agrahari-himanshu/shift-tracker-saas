import { NotFoundException } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { LastOwnerCannotBeRemovedException } from '@shift-tracker/exceptions';

function makePrismaStub(memberships: Array<{ id: string; companyId: string; role: string }>) {
  return {
    companyMembership: {
      findFirst: jest.fn(async ({ where }: any) => memberships.find((m) => m.id === where.id && m.companyId === where.companyId) ?? null),
      count: jest.fn(async ({ where }: any) => memberships.filter((m) => m.companyId === where.companyId && m.role === where.role).length),
      delete: jest.fn(async ({ where }: any) => {
        const idx = memberships.findIndex((m) => m.id === where.id);
        memberships.splice(idx, 1);
      }),
    },
  };
}

describe('CompaniesService.removeMember — last-owner guard (US-2.4)', () => {
  it('throws LastOwnerCannotBeRemovedException when exactly one OWNER membership remains', async () => {
    const memberships = [{ id: 'm1', companyId: 'c1', role: 'OWNER' }];
    const prisma = makePrismaStub(memberships);
    const service = new CompaniesService(prisma as any, {} as any, {} as any, {} as any);

    await expect(service.removeMember('c1', 'm1')).rejects.toThrow(LastOwnerCannotBeRemovedException);
    expect(memberships).toHaveLength(1); // not deleted
  });

  it('allows removal once a second OWNER membership exists', async () => {
    const memberships = [
      { id: 'm1', companyId: 'c1', role: 'OWNER' },
      { id: 'm2', companyId: 'c1', role: 'OWNER' },
    ];
    const prisma = makePrismaStub(memberships);
    const service = new CompaniesService(prisma as any, {} as any, {} as any, {} as any);

    await service.removeMember('c1', 'm2');
    expect(memberships).toHaveLength(1);
  });

  it('404s for a membership id that does not belong to this company (cross-tenant, not 403)', async () => {
    const memberships = [{ id: 'm1', companyId: 'other-company', role: 'OWNER' }];
    const prisma = makePrismaStub(memberships);
    const service = new CompaniesService(prisma as any, {} as any, {} as any, {} as any);

    await expect(service.removeMember('c1', 'm1')).rejects.toThrow(NotFoundException);
  });
});
