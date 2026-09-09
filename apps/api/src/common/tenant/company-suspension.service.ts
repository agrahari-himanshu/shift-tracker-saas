import { Injectable } from '@nestjs/common';
import { CompanySuspendedException } from '@shift-tracker/exceptions';
import { PrismaService } from '../prisma/prisma.service';

/**
 * TDD §4.1 — the single suspension check shared by every entry point into a company's data,
 * whether the caller authenticated with a user JWT (`TenantGuard`) or a device JWT
 * (`DeviceAuthGuard`). `CompanySuspendedException`'s own doc comment already states the intent
 * this service enforces: "a suspended company blocks its Owners/Managers/kiosks ... before any
 * handler runs." Extracted out of `TenantGuard` so a second guard never has to reinvent or
 * inline this check (project invariant: a guard never inlines entitlement/suspension logic, it
 * delegates to a shared service).
 *
 * `Company` is not itself a tenant-scoped model (§4.1's `TENANT_SCOPED_MODELS` list) — it IS the
 * tenant — so this lookup is legal on the default `PrismaService` with no tenant context
 * already established, which is exactly the situation both callers are in (a `TenantGuard`/
 * `DeviceAuthGuard` invocation runs before any tenant context has been set for the request).
 *
 * Fail-closed (TDD §4/FDD §4.3): a company that cannot be resolved at all is treated the same
 * as a suspended one — reject, never silently allow through on an unresolved lookup.
 */
@Injectable()
export class CompanySuspensionService {
  constructor(private readonly prisma: PrismaService) {}

  async assertNotSuspended(companyId: string): Promise<void> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company || company.status === 'SUSPENDED') {
      throw new CompanySuspendedException();
    }
  }
}
