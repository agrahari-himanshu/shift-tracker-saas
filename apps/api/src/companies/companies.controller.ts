import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Delete, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  UpdateCompanyRequestDto,
  CompanyResponseDto,
  InviteRequestDto,
  PaginatedAuditLogResponseDto,
  PaginatedMembersResponseDto,
} from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles, CurrentUser, AuthenticatedUser } from '@shift-tracker/decorators';
import { CompaniesService } from './companies.service';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';
import { AuthorizationService } from '../auth/authorization.service';

/**
 * Every route here requires the caller's JWT-resolved `companyId` to match `:id` in the
 * route — resolved via `assertOwnCompany` below, not an inline comparison scattered per
 * handler. A mismatch returns 404, never 403 (TDD §4.1/§4.3's disclosure rule): a Company B
 * owner asking about Company A must not learn Company A exists.
 */
@ApiTags('companies')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@UseInterceptors(AuditLogInterceptor)
export class CompaniesController {
  constructor(
    private readonly companiesService: CompaniesService,
    private readonly rateLimiter: RateLimiterService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private assertOwnCompany(user: AuthenticatedUser, routeCompanyId: string) {
    if (user.companyId !== routeCompanyId) {
      throw new NotFoundException();
    }
  }

  @Get('companies/:id')
  @Roles('OWNER')
  async getCompany(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<CompanyResponseDto> {
    this.assertOwnCompany(user, id);
    const company = await this.companiesService.getById(id);
    return plainToInstance(CompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Patch('companies/:id')
  @Roles('OWNER')
  @Audit({ action: 'company.updated', entityType: 'Company' })
  async updateCompany(
    @Param('id') id: string,
    @Body() body: UpdateCompanyRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CompanyResponseDto> {
    this.assertOwnCompany(user, id);
    const company = await this.companiesService.update(id, body.name);
    return plainToInstance(CompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Post('companies/:id/invites')
  @Roles('OWNER')
  @Audit({ action: 'invite.created', entityType: 'Invite' })
  async createInvite(
    @Param('id') id: string,
    @Body() body: InviteRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.assertOwnCompany(user, id);
    // TDD §6.4/§12 — caps mass-invite abuse, distinct from the (deliberately unrated) accept side.
    await this.rateLimiter.assertWithinLimit('invite', id, 20, 60 * 60);
    const invite = await this.companiesService.createInvite(id, user.userId, body.invitedEmail, body.role, body.restaurantId);
    return { id: invite.id, invitedEmail: invite.invitedEmail, role: invite.role, expiresAt: invite.expiresAt };
  }

  @Delete('companies/:id/members/:membershipId')
  @Roles('OWNER')
  @Audit({ action: 'company_membership.revoked', entityType: 'CompanyMembership', entityIdFrom: 'param', entityIdParam: 'membershipId' })
  async removeMember(@Param('id') id: string, @Param('membershipId') membershipId: string, @CurrentUser() user: AuthenticatedUser) {
    this.assertOwnCompany(user, id);
    await this.companiesService.removeMember(id, membershipId);
    return { id: membershipId };
  }

  /**
   * Scoping delegates entirely to `AuthorizationService.getAccessibleRestaurantIds` (never an
   * inline role comparison here) — `OWNER`/`PLATFORM_ADMIN` get `null` (company-wide),
   * `MANAGER` gets their own `RestaurantManager` restaurant ids (possibly empty), matching
   * `GET /companies/:id/reports/dashboard`'s scoping rule (TDD §18.2/§5).
   */
  @Get('companies/:id/audit-log')
  @Roles('OWNER', 'MANAGER')
  async listAuditLog(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ): Promise<PaginatedAuditLogResponseDto> {
    this.assertOwnCompany(user, id);
    const restaurantIds = await this.authorizationService.getAccessibleRestaurantIds(user, id);
    const result = await this.companiesService.listAuditLog(id, Number(page), Number(pageSize), restaurantIds);
    return plainToInstance(PaginatedAuditLogResponseDto, result, { excludeExtraneousValues: true });
  }

  @Get('companies/:id/members')
  @Roles('OWNER')
  async listMembers(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ): Promise<PaginatedMembersResponseDto> {
    this.assertOwnCompany(user, id);
    // TODO(Phase 2): add the MANAGER branch — when RestaurantManager rows exist
    const result = await this.companiesService.listMembers(id, Number(page), Number(pageSize));
    return plainToInstance(PaginatedMembersResponseDto, result, { excludeExtraneousValues: true });
  }
}
