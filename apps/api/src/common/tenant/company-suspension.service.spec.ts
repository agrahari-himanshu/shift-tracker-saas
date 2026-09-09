import { CompanySuspendedException } from '@shift-tracker/exceptions';
import { CompanySuspensionService } from './company-suspension.service';

function makePrismaStub(company: { status: string } | null) {
  return { company: { findUnique: jest.fn(async () => company) } };
}

describe('CompanySuspensionService (TDD §4.1) — shared by TenantGuard and DeviceAuthGuard', () => {
  it('resolves without throwing for an active company', async () => {
    const prisma = makePrismaStub({ status: 'ACTIVE' });
    const service = new CompanySuspensionService(prisma as any);

    await expect(service.assertNotSuspended('company-1')).resolves.toBeUndefined();
  });

  it('throws CompanySuspendedException for a suspended company', async () => {
    const prisma = makePrismaStub({ status: 'SUSPENDED' });
    const service = new CompanySuspensionService(prisma as any);

    await expect(service.assertNotSuspended('company-1')).rejects.toThrow(CompanySuspendedException);
  });

  it('fails closed (throws) when the company cannot be resolved at all', async () => {
    const prisma = makePrismaStub(null);
    const service = new CompanySuspensionService(prisma as any);

    await expect(service.assertNotSuspended('missing-company')).rejects.toThrow(CompanySuspendedException);
  });
});
