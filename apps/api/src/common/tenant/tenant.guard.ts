import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { setTenantContext } from './tenant-context';
import { CompanySuspensionService } from './company-suspension.service';

/**
 * TDD §4.1: resolves `companyId` from the authenticated user's JWT (device tokens go through
 * the sibling `DeviceAuthGuard` instead) BEFORE the handler runs, and:
 *  1. Delegates to the shared `CompanySuspensionService.assertNotSuspended` (throws
 *     `CompanySuspendedException`, 403) — this runs before any tenant-scoped Prisma query, so a
 *     suspended company's Owners/Managers are blocked everywhere, not just at login. Kept as a
 *     shared service (rather than inlined here) so `DeviceAuthGuard` enforces the identical
 *     check for device-authenticated kiosk requests without duplicating it.
 *  2. Populates the AsyncLocalStorage tenant context the Prisma middleware reads from.
 *
 * Must run AFTER `JwtAuthGuard` (needs `req.user` populated) and only on company-scoped
 * routes — `platform-admin` routes use `PlatformAdminGuard` instead and never pass through
 * here, since a `PLATFORM_ADMIN` JWT carries no `companyId` to resolve.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly companySuspension: CompanySuspensionService,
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

    await this.companySuspension.assertNotSuspended(user.companyId);

    setTenantContext({
      companyId: user.companyId,
      userId: user.userId,
      role: user.role,
    });

    this.logger.assign({ companyId: user.companyId, userId: user.userId });

    return true;
  }
}
