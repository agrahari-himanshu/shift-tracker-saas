import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateRestaurantRequestDto, UpdateRestaurantRequestDto } from '@shift-tracker/types';

/**
 * Utility to validate IANA timezone identifiers.
 * Uses Intl.DateTimeFormat which maintains the canonical timezone list.
 */
function isValidIanaTimezone(tz: string): boolean {
  try {
    // Test if the timezone is valid by attempting to create a formatter
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

@Injectable()
export class RestaurantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * TDD §5: Cross-tenant access returns 404, not 403.
   * The tenant-scoped Prisma middleware ensures this implicitly, but we
   * throw NotFoundException for consistency.
   */
  async getById(restaurantId: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });
    if (!restaurant) throw new NotFoundException();
    return restaurant;
  }

  /**
   * List all restaurants for the current company (tenant).
   * Tenant scoping via Prisma middleware ensures only this company's restaurants are returned.
   */
  /**
   * `restaurantIds`: `null` means company-wide (OWNER/PLATFORM_ADMIN), an array restricts to
   * exactly those restaurants (MANAGER) — an empty array must fail closed to zero rows, never
   * fall through to the unfiltered query, mirroring `AuthorizationService
   * .getAccessibleRestaurantIds`'s contract and `CompaniesService.listAuditLog`'s/
   * `ReportingService`'s existing OWNER-vs-MANAGER scoping shape (TDD §18.2/§5).
   */
  async list(restaurantIds: string[] | null = null) {
    const scope = restaurantIds !== null ? { id: { in: restaurantIds } } : {};
    return this.prisma.restaurant.findMany({
      where: scope,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * TDD §5: Only OWNER can create restaurants (enforced by controller guard).
   * Validates timezone is a valid IANA identifier.
   */
  async create(companyId: string, dto: CreateRestaurantRequestDto) {
    if (!isValidIanaTimezone(dto.timezone)) {
      throw new BadRequestException(`Invalid IANA timezone: ${dto.timezone}`);
    }

    const restaurant = await this.prisma.restaurant.create({
      data: {
        companyId,
        name: dto.name,
        address: dto.address,
        timezone: dto.timezone,
        deviceAuthRequired: dto.deviceAuthRequired ?? false,
      },
    });

    return restaurant;
  }

  /**
   * TDD §5: Update restaurant details. All fields optional.
   * Validates timezone if provided.
   */
  async update(restaurantId: string, dto: UpdateRestaurantRequestDto) {
    const restaurant = await this.getById(restaurantId);

    if (dto.timezone && !isValidIanaTimezone(dto.timezone)) {
      throw new BadRequestException(`Invalid IANA timezone: ${dto.timezone}`);
    }

    const updated = await this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.address && { address: dto.address }),
        ...(dto.timezone && { timezone: dto.timezone }),
        ...(dto.deviceAuthRequired !== undefined && { deviceAuthRequired: dto.deviceAuthRequired }),
      },
    });

    return updated;
  }

  /**
   * TDD §5: Delete restaurant (soft-delete via isDeleted flag).
   * Only OWNER can delete (enforced by controller guard).
   */
  async delete(restaurantId: string) {
    const restaurant = await this.getById(restaurantId);

    await this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: { isDeleted: true },
    });

    return restaurant;
  }
}
