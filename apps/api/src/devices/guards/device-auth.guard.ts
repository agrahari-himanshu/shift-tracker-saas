import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { DevicesService } from '../devices.service';

/**
 * TDD §9/FDD §7.3 step 4 — for kiosk punch endpoints (a later phase wires the actual routes;
 * this guard exists and works now so that phase only needs `@UseGuards(DeviceAuthGuard)`).
 *
 * Verifies the bearer token's signature AND does the DB lookup against
 * `Device.currentTokenId`/`revokedAt` via `DevicesService.verifyDeviceToken` — signature
 * validity alone is never sufficient. Attaches a thin `req.device = { id, restaurantId }` (no
 * full entity, mirroring the realtime gateway's "thin payload" principle) for downstream
 * handlers.
 */
@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(private readonly devicesService: DevicesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Missing device token.');
    }

    const device = await this.devicesService.verifyDeviceToken(token);
    request.device = { id: device.id, restaurantId: device.restaurantId };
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
