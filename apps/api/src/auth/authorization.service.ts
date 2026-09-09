import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@shift-tracker/decorators';
import { RestaurantManagerService } from '../restaurants/restaurant-manager.service';

/**
 * The single place role comparisons happen (FDD §7.4). `RolesGuard` and controllers never
 * inline `user.role === 'OWNER'` — they call this service so the comparison logic has one
 * home, and so a future restaurant-membership check (Phase 2's `MANAGER` scoping) has
 * somewhere to slot in without touching every call site.
 */
@Injectable()
export class AuthorizationService {
  constructor(private readonly restaurantManagerService: RestaurantManagerService) {}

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

  /**
   * Check if a user can access a specific restaurant (TDD §6.1, §5 line 493).
   * For PLATFORM_ADMIN: always true.
   * For OWNER: always true (all restaurants in company are accessible).
   * For MANAGER: only if they have RestaurantManager membership for this restaurant.
   * Returns false otherwise.
   */
  async canAccessRestaurant(
    user: AuthenticatedUser | undefined,
    restaurantId: string,
  ): Promise<boolean> {
    if (!user) return false;

    // PLATFORM_ADMIN can access any restaurant
    if (user.isPlatformAdmin) return true;

    // OWNER can access any restaurant in their company
    if (user.role === 'OWNER') return true;

    // MANAGER can only access restaurants where they have RestaurantManager membership
    if (user.role === 'MANAGER') {
      return this.restaurantManagerService.isManagerForRestaurant(user.userId, restaurantId, user.companyId!);
    }

    return false;
  }

  /**
   * TDD §18.2 — `GET /companies/:id/reports/dashboard` scopes exactly like
   * `GET /companies/:id/audit-log` (§5): `OWNER`/`PLATFORM_ADMIN` see the whole company (`null`
   * = "no restaurant filter needed"), `MANAGER` is restricted to their own
   * `RestaurantManager` rows (an empty array, not `null`, if they manage none — callers must
   * apply it as an explicit `restaurantId IN (...)` filter, never skip filtering on an empty
   * result, so a Manager with zero assignments fails closed to zero rows rather than falling
   * through to the unfiltered company-wide query).
   */
  async getAccessibleRestaurantIds(user: AuthenticatedUser | undefined, companyId: string): Promise<string[] | null> {
    if (!user) return [];
    if (user.isPlatformAdmin || user.role === 'OWNER') return null;
    if (user.role === 'MANAGER') {
      return this.restaurantManagerService.listManagedRestaurantIds(user.userId, companyId);
    }
    return [];
  }
}
