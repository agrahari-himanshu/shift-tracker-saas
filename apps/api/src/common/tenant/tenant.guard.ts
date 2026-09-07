import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../prisma/prisma.service';
import { setTenantContext } from './tenant-context';
import { CompanySuspendedException } from '../exceptions/domain.exceptions';

/**
 * TDD §4.1: resolves `companyId` from the authenticated user's JWT (device tokens are a
 * later-phase concern, not touched here) BEFORE the handler runs, and:
 *  1. Loads the resolved Company's `status` and throws `CompanySuspendedException` (403) if
 *     `SUSPENDED` — this runs before any tenant-scoped Prisma query, so a suspended company's
 *     Owners/Managers are blocked everywhere, not just at login.
 *  2. Populates the AsyncLocalStorage tenant context the Prisma middleware reads from.
 *
 * Must run AFTER `JwtAuthGuard` (needs `req.user` populated) and only on company-scoped
 * routes — `platform-admin` routes use `PlatformAdminGuard` instead and never pass through
 * here, since a `PLATFORM_ADMIN` JWT carries no `companyId` to resolve.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('TenantGuard');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user?.companyId) {
      throw new ForbiddenException('No company context on this request.');
    }

    // Company is not itself a tenant-scoped model (§4.1's TENANT_SCOPED_MODELS list), so this
    // lookup is legal on the default PrismaService without a companyId already in context.
    const company = await this.prisma.company.findUnique({ where: { id: user.companyId } });
    if (!company) {
      throw new ForbiddenException('No company context on this request.');
    }
    if (company.status === 'SUSPENDED') {
      throw new CompanySuspendedException();
    }

    setTenantContext({
      companyId: user.companyId,
      userId: user.userId,
      role: user.role,
    });

    this.logger.assign({ companyId: user.companyId, userId: user.userId });

    return true;
  }
}
