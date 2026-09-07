import { Injectable, NotFoundException } from '@nestjs/common';
import { PlatformPrismaService } from './platform-prisma.service';

/**
 * Every method here uses `PlatformPrismaService` (TDD §4.1) — the one Prisma client with no
 * tenant-scoping middleware attached. This is the only module allowed to run these queries.
 */
@Injectable()
export class PlatformAdminService {
  constructor(private readonly platformPrisma: PlatformPrismaService) {}

  async getCompany(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({
      where: { id: companyId },
      include: { owner: true },
    });
    if (!company) throw new NotFoundException();
    return {
      ...company,
      ownerEmail: company.owner.email,
    };
  }

  async listCompanies(status: 'ACTIVE' | 'SUSPENDED' | undefined, page: number, pageSize: number) {
    const where = status ? { status } : {};
    const [items, total] = await this.platformPrisma.$transaction([
      this.platformPrisma.company.findMany({
        where,
        include: { owner: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.platformPrisma.company.count({ where }),
    ]);
    // Map to include ownerEmail from the owner relation
    const itemsWithEmail = items.map((company) => ({
      ...company,
      ownerEmail: company.owner.email,
    }));
    return { items: itemsWithEmail, total, page, pageSize };
  }

  async suspend(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId }, include: { owner: true } });
    if (!company) throw new NotFoundException();
    const updated = await this.platformPrisma.company.update({
      where: { id: companyId },
      data: { status: 'SUSPENDED' },
      include: { owner: true },
    });
    return {
      ...updated,
      ownerEmail: updated.owner.email,
    };
  }

  async reinstate(companyId: string) {
    const company = await this.platformPrisma.company.findUnique({ where: { id: companyId }, include: { owner: true } });
    if (!company) throw new NotFoundException();
    const updated = await this.platformPrisma.company.update({
      where: { id: companyId },
      data: { status: 'ACTIVE' },
      include: { owner: true },
    });
    return {
      ...updated,
      ownerEmail: updated.owner.email,
    };
  }
}
