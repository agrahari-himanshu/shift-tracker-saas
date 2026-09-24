import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RETENTION_HANDLERS, RetentionProcessor } from '@shift-tracker/queue';
import { AuthModule } from '../auth/auth.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { StaffDataLifecycleController } from './staff-data-lifecycle.controller';
import { UserDataLifecycleController } from './user-data-lifecycle.controller';
import { DataExportService } from './data-export.service';
import { DataErasureService } from './data-erasure.service';
import { RetentionHandler } from './retention.handler';

/**
 * FDD/TDD §8.2 (2026-09-24 GDPR/CCPA revision) — export, right-to-erasure, and the retention
 * housekeeping job. `AuthModule` for `JwtAuthGuard`/`TenantGuard`/`RolesGuard`/
 * `AuthorizationService`; `RestaurantsModule` for the same cross-tenant-restaurant 404 check
 * `StaffController` uses. `AuditLogService`/`AuditLogInterceptor` come from `AuditLogModule`,
 * which is `@Global()` (registered once in `AppModule`) — not re-imported here.
 */
@Module({
  imports: [AuthModule, RestaurantsModule, ConfigModule],
  controllers: [StaffDataLifecycleController, UserDataLifecycleController],
  providers: [
    DataExportService,
    DataErasureService,
    RetentionHandler,
    { provide: RETENTION_HANDLERS, useExisting: RetentionHandler },
    RetentionProcessor,
  ],
  exports: [DataExportService, DataErasureService],
})
export class DataLifecycleModule {}
