import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { DevicesService } from '../devices.service';
import { setTenantContext } from '../../common/tenant/tenant-context';
import { CompanySuspensionService } from '../../common/tenant/company-suspension.service';

/**
 * TDD §9/FDD §7.3 step 4 — for kiosk punch endpoints (the `timelogs` module's clock-in/out/
 * break-start/break-end routes, wired once that phase exists).
 *
 * Verifies the bearer token's signature AND does the DB lookup against
 * `Device.currentTokenId`/`revokedAt` via `DevicesService.verifyDeviceToken` — signature
 * validity alone is never sufficient. Attaches a thin `req.device = { id, restaurantId,
 * companyId }` (no full entity, mirroring the realtime gateway's "thin payload" principle) for
 * downstream handlers.
 *
 * Also enforces the exact same suspension check `TenantGuard` runs for JWT-authenticated
 * requests, via the identical shared `CompanySuspensionService.assertNotSuspended` (TDD §4.1 —
 * `CompanySuspendedException`'s own doc comment already calls out "kiosks" as blocked here,
 * not just Owners/Managers). Runs BEFORE the tenant context is populated below, so a suspended
 * company's device is rejected with 403 before any tenant-scoped Prisma query for the request
 * can run — fail-closed, matching TDD §4/FDD §4.3. This is deliberately not the cross-tenant
 * "404, never 403" case: the device IS a real, authenticated device of a real company, so a
 * 403 here is the correct and consistent signal.
 *
 * Also fills in the request's AsyncLocalStorage tenant-context store (already established,
 * empty, by `TenantContextMiddleware` — see `setTenantContext`'s doc comment for why this must
 * mutate that existing store rather than open a fresh one from inside a guard) with the
 * verified device's `companyId`/`restaurantId`/`deviceId` — mirroring exactly what `TenantGuard`
 * does for a JWT-authenticated request. Without this, any tenant-scoped Prisma query made from
 * a device-authenticated route (e.g. `TimeLogsService.clockIn`) would hit
 * `tenantScopingMiddleware`'s fail-closed throw, since a device token carries no `req.user` for
 * `TenantGuard` to read.
 */
@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(
    private readonly devicesService: DevicesService,
    private readonly companySuspension: CompanySuspensionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Missing device token.');
    }

    const device = await this.devicesService.verifyDeviceToken(token);
    await this.companySuspension.assertNotSuspended(device.companyId);
    request.device = { id: device.id, restaurantId: device.restaurantId, companyId: device.companyId };
    setTenantContext({ companyId: device.companyId, restaurantId: device.restaurantId, deviceId: device.id });
    return true;
  }

  private extractToken(request: { headers?: Record<string, string | string[] | undefined> }): string | undefined {
    const header = request.headers?.authorization;
    if (typeof header !== 'string') return undefined;
    const [scheme, value] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !value) return undefined;
    return value;
  }
}
