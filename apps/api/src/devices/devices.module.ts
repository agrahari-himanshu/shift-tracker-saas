import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DevicesController } from './devices.controller';
import { RestaurantDevicesController } from './restaurant-devices.controller';
import { DevicesService } from './devices.service';
import { DeviceAuthGuard } from './guards/device-auth.guard';

@Module({
  imports: [
    // AuthModule: JwtAuthGuard/TenantGuard/RolesGuard/AuthorizationService for the
    // authenticated routes. FeatureFlagsModule: FeatureFlagService/FeatureFlagGuard — never
    // an inline entitlement check. CacheModule: RateLimiterService's Redis-backed counters.
    // RestaurantsModule: RestaurantsService, so `RestaurantDevicesController` can 404 a
    // cross-tenant restaurant id the same way `StaffController` does for its own nested route.
    AuthModule,
    FeatureFlagsModule,
    RestaurantsModule,
    CacheModule,
    ConfigModule,
    // A device JWT is signed with its OWN secret (`DEVICE_JWT_SECRET`), distinct from user
    // access tokens' `JWT_ACCESS_SECRET` (TDD §9) — registered locally in this module (not
    // imported from AuthModule's own `JwtModule.registerAsync`) so `DevicesService`'s
    // `JwtService` resolves to THIS registration, not the user-auth one.
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('DEVICE_JWT_SECRET', 'dev-device-secret-change-me'),
        // Deliberately no `signOptions.expiresIn` — TDD §9: device tokens have no expiry
        // claim, revocation is by `currentTokenId`/`revokedAt` lookup, not JWT expiry.
      }),
    }),
  ],
  controllers: [DevicesController, RestaurantDevicesController],
  providers: [DevicesService, DeviceAuthGuard, RateLimiterService],
  exports: [DevicesService, DeviceAuthGuard],
})
export class DevicesModule {}
