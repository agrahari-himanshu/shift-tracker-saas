import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './common/prisma/prisma.service';
import { HealthController } from './common/health/health.controller';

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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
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
    AuditLogModule,
    FeatureFlagsModule,
    PayrollPoliciesModule,
    ReportingModule,
  ],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {}
