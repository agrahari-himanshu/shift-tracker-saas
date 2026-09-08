import { Module } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AuthModule } from '../auth/auth.module';
import { RestaurantManagerModule } from './restaurant-manager.module';
import { RestaurantsService } from './restaurants.service';
import { RestaurantsController } from './restaurants.controller';
import { StaffService } from '../staff/staff.service';
import { StaffController } from '../staff/staff.controller';

@Module({
  // AuthModule provides RolesGuard/AuthorizationService, needed by RestaurantsController and
  // StaffController's @UseGuards(..., RolesGuard). RestaurantManagerModule is imported (not
  // re-declared as a provider here) so both this module and AuthModule share the same
  // RestaurantManagerService instance without creating an import cycle between them — see
  // RestaurantManagerModule's doc comment.
  imports: [AuthModule, RestaurantManagerModule],
  controllers: [RestaurantsController, StaffController],
  providers: [RestaurantsService, StaffService, PrismaService, AuditLogService],
  exports: [RestaurantsService, RestaurantManagerModule, StaffService],
})
export class RestaurantsModule {}
