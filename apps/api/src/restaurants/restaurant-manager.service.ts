import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class RestaurantManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Assign a user as a RestaurantManager for a specific restaurant.
   * TDD §5: Only OWNER can assign managers (enforced by controller guard).
   * Returns the created RestaurantManager row.
   */
  async assignManager(companyId: string, restaurantId: string, userId: string) {
    // Verify restaurant belongs to this company
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant || restaurant.companyId !== companyId) {
      throw new NotFoundException();
    }

    // Check if user is already a manager for this restaurant
    const existingManager = await this.prisma.restaurantManager.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    if (existingManager) {
      throw new BadRequestException('User is already a manager for this restaurant');
    }

    const manager = await this.prisma.restaurantManager.create({
      data: {
        userId,
        restaurantId,
        companyId,
      },
    });

    return manager;
  }

  /**
   * Revoke a user's RestaurantManager role for a specific restaurant.
   * TDD §5: Only OWNER can revoke managers (enforced by controller guard).
   * This implements the symmetric grant/revoke pattern (FDD §7.4).
   */
  async revokeManager(companyId: string, restaurantId: string, userId: string) {
    // Verify restaurant belongs to this company
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant || restaurant.companyId !== companyId) {
      throw new NotFoundException();
    }

    // Find and delete the RestaurantManager row
    const manager = await this.prisma.restaurantManager.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    if (!manager) {
      throw new NotFoundException('Manager assignment not found');
    }

    await this.prisma.restaurantManager.delete({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    return manager;
  }

  /**
   * List all managers for a specific restaurant.
   * Tenant-scoped via Prisma middleware.
   */
  async listManagersByRestaurant(restaurantId: string) {
    return this.prisma.restaurantManager.findMany({
      where: { restaurantId },
      include: { user: { select: { id: true, email: true } } },
    });
  }

  /**
   * List every restaurantId a user manages within a given company (TDD §18.2's dashboard
   * endpoint reuses the same Manager-scoping rule as `GET /companies/:id/audit-log`, §5) —
   * `AuthorizationService.getAccessibleRestaurantIds` is the one caller of this, so no
   * controller inlines a `RestaurantManager` lookup itself.
   */
  async listManagedRestaurantIds(userId: string, companyId: string): Promise<string[]> {
    const rows = await this.prisma.restaurantManager.findMany({
      where: { userId, companyId },
      select: { restaurantId: true },
    });
    return rows.map((row) => row.restaurantId);
  }

  /**
   * Check if a user is a manager for a specific restaurant (TDD §6.1).
   * Verifies that the user is a manager AND that the restaurant belongs to the company.
   * Used by AuthorizationService to verify MANAGER role permissions and restrict cross-restaurant access.
   */
  async isManagerForRestaurant(
    userId: string,
    restaurantId: string,
    companyId: string,
  ): Promise<boolean> {
    const manager = await this.prisma.restaurantManager.findUnique({
      where: {
        userId_restaurantId: {
          userId,
          restaurantId,
        },
      },
    });

    // Verify the RestaurantManager exists and belongs to the specified company
    return !!manager && manager.companyId === companyId;
  }
}
