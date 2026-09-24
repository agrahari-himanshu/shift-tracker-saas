import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { HealthController } from './common/health/health.controller';
import { PrismaModule } from './common/prisma/prisma.module';
import { CacheModule } from '@shift-tracker/cache';
import { LoggerModule } from '@shift-tracker/logging';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { TenantContextMiddleware } from './common/tenant/tenant-context.middleware';

// Core module shells (will be populated in Phase 1+)
import { AuthModule } from './auth/auth.module';
import { PlatformAdminModule } from './platform-admin/platform-admin.module';
import { CompaniesModule } from './companies/companies.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { StaffModule } from './staff/staff.module';
import { ShiftsModule } from './shifts/shifts.module';
import { SchedulesAiModule } from './schedules-ai/schedules-ai.module';
import { TimelogsModule } from './timelogs/timelogs.module';
import { DevicesModule } from './devices/devices.module';
import { RealtimeModule } from './realtime/realtime.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuditLogModule } from './audit-log/audit-log.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';
import { PayrollPoliciesModule } from './payroll-policies/payroll-policies.module';
import { ReportingModule } from './reporting/reporting.module';
import { BillingModule } from './billing/billing.module';
import { ObservabilityModule } from './observability/observability.module';
import { DataLifecycleModule } from './data-lifecycle/data-lifecycle.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    EventEmitterModule.forRoot(),
    LoggerModule,
    PrismaModule,
    CacheModule,
    AuditLogModule,
    // Core bounded-context modules
    AuthModule,
    PlatformAdminModule,
    CompaniesModule,
    RestaurantsModule,
    StaffModule,
    ShiftsModule,
    SchedulesAiModule,
    TimelogsModule,
    DevicesModule,
    RealtimeModule,
    NotificationsModule,
    FeatureFlagsModule,
    PayrollPoliciesModule,
    ReportingModule,
    BillingModule,
    ObservabilityModule,
    DataLifecycleModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
    { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantContextMiddleware).forRoutes('*');
  }
}
