import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FeatureFlagService } from './feature-flag.service';
import { REQUIRES_FEATURE_KEY } from './requires-feature.decorator';

/** Requires `TenantGuard` to have already run (needs `req.user.companyId`). */
@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const key = this.reflector.getAllAndOverride<string | undefined>(REQUIRES_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!key) return true;

    const request = context.switchToHttp().getRequest();
    const companyId = request.user?.companyId;
    if (!companyId) {
      throw new ForbiddenException('No company context on this request.');
    }

    const enabled = await this.featureFlagService.isEnabled(companyId, key);
    if (!enabled) {
      throw new ForbiddenException(`Feature "${key}" is not enabled for this company.`);
    }
    return true;
  }
}
