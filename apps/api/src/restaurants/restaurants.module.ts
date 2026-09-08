import { Module } from '@nestjs/common';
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
  // `PrismaService` is deliberately NOT listed here — `PrismaModule` is `@Global()` and already
  // provides it app-wide. Re-declaring the class here previously created a second, competing
  // DI registration for the same token: this module's own services (and anything resolving the
  // token ambiguously, e.g. test helpers' `app.get(PrismaService)`) could end up with a bare,
  // un-wrapped `PrismaService` instance instead of the RLS-session-aware client `PrismaModule`'s
  // factory provider builds (TDD §4.2) — silently reintroducing the exact RLS gap this fixes.
  imports: [AuthModule, RestaurantManagerModule],
  controllers: [RestaurantsController, StaffController],
  providers: [RestaurantsService, StaffService, AuditLogService],
  exports: [RestaurantsService, RestaurantManagerModule, StaffService],
})
export class RestaurantsModule {}
