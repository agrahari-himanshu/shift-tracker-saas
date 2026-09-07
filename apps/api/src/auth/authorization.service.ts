import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

/**
 * The single place role comparisons happen (FDD §7.4). `RolesGuard` and controllers never
 * inline `user.role === 'OWNER'` — they call this service so the comparison logic has one
 * home, and so a future restaurant-membership check (Phase 2's `MANAGER` scoping) has
 * somewhere to slot in without touching every call site.
 */
@Injectable()
export class AuthorizationService {
  hasAnyRole(user: AuthenticatedUser | undefined, allowed: string[]): boolean {
    if (!user) return false;
    if (allowed.includes('PLATFORM_ADMIN')) {
      if (user.isPlatformAdmin) return true;
    }
    if (!user.role) return false;
    return allowed.includes(user.role);
  }

  isPlatformAdmin(user: AuthenticatedUser | undefined): boolean {
    return Boolean(user?.isPlatformAdmin);
  }

  isOwner(user: AuthenticatedUser | undefined): boolean {
    return user?.role === 'OWNER';
  }
}
