import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthorizationService } from '../auth/authorization.service';

/** Requires `JwtAuthGuard` to have already run. Delegates the role check (FDD §7.4). */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly authorization: AuthorizationService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (!this.authorization.isPlatformAdmin(request.user)) {
      throw new ForbiddenException('Platform admin access required.');
    }
    return true;
  }
}
