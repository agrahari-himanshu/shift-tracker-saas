import { Controller, Get, Param, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { ListCompaniesQueryDto, PaginatedPlatformCompaniesResponseDto, PlatformCompanyResponseDto } from '@shift-tracker/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlatformAdminGuard } from './platform-admin.guard';
import { PlatformAdminService } from './platform-admin.service';
import { Audit } from '../audit-log/audit.decorator';
import { AuditLogInterceptor } from '../audit-log/audit-log.interceptor';

@ApiTags('platform-admin')
@ApiBearerAuth('access-token')
@Controller('platform/companies')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@UseInterceptors(AuditLogInterceptor)
export class PlatformAdminController {
  constructor(private readonly platformAdminService: PlatformAdminService) {}

  @Get()
  async list(@Query() query: ListCompaniesQueryDto): Promise<PaginatedPlatformCompaniesResponseDto> {
    const result = await this.platformAdminService.listCompanies(query.status, query.page ?? 1, query.pageSize ?? 20);
    return plainToInstance(PaginatedPlatformCompaniesResponseDto, result, { excludeExtraneousValues: true });
  }

  @Get(':id')
  async getCompany(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.getCompany(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Post(':id/suspend')
  @Audit({ action: 'company.suspended', entityType: 'Company' })
  async suspend(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.suspend(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }

  @Post(':id/reinstate')
  @Audit({ action: 'company.reinstated', entityType: 'Company' })
  async reinstate(@Param('id') id: string): Promise<PlatformCompanyResponseDto> {
    const company = await this.platformAdminService.reinstate(id);
    return plainToInstance(PlatformCompanyResponseDto, company, { excludeExtraneousValues: true });
  }
}
