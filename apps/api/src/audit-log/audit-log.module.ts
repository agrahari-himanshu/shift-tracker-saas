import { Global, Module } from '@nestjs/common';
import { AuditLogService } from './audit-log.service';
import { AuditLogInterceptor } from './audit-log.interceptor';

/**
 * Global so `AuditLogInterceptor`/`AuditLogService` can be depended on from any controller
 * (companies, platform-admin, feature-flags this phase) without each importing this module.
 */
@Global()
@Module({
  providers: [AuditLogService, AuditLogInterceptor],
  exports: [AuditLogService, AuditLogInterceptor],
})
export class AuditLogModule {}
