import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { ShiftsController } from './shifts.controller';
import { ShiftsService } from './shifts.service';

@Module({
  // AuthModule: JwtAuthGuard/TenantGuard/RolesGuard/AuthorizationService, needed by
  // ShiftsController's @UseGuards(..., RolesGuard). RestaurantsModule: RestaurantsService, so
  // ShiftsController can 404 a cross-tenant restaurant id the same way StaffController does.
  imports: [AuthModule, RestaurantsModule],
  controllers: [ShiftsController],
  providers: [ShiftsService],
  exports: [ShiftsService],
})
export class ShiftsModule {}
