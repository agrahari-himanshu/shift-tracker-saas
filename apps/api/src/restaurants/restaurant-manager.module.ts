import { Module } from '@nestjs/common';
import { RestaurantManagerService } from './restaurant-manager.service';

/**
 * Extracted from RestaurantsModule so both AuthModule (AuthorizationService needs
 * RestaurantManagerService for MANAGER restaurant-scoping, TDD §6.1) and RestaurantsModule
 * (its controller needs RolesGuard/AuthorizationService from AuthModule) can depend on this
 * service without creating an AuthModule <-> RestaurantsModule import cycle.
 *
 * RestaurantManagerService only needs PrismaService and AuditLogService, both of which come
 * from @Global() modules (PrismaModule, AuditLogModule), so this module has no imports of its
 * own — it's intentionally dependency-free.
 */
@Module({
  providers: [RestaurantManagerService],
  exports: [RestaurantManagerService],
})
export class RestaurantManagerModule {}
