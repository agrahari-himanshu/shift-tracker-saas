import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DevicesController } from './devices.controller';
import { RestaurantDevicesController } from './restaurant-devices.controller';
import { DevicesService } from './devices.service';
import { DeviceAuthGuard } from './guards/device-auth.guard';
import { DEVICE_JWT_SERVICE } from './device-jwt.token';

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
  ],
  controllers: [DevicesController, RestaurantDevicesController],
  providers: [
    DevicesService,
    DeviceAuthGuard,
    RateLimiterService,
    // A device JWT is signed with its OWN secret (`DEVICE_JWT_SECRET`), distinct from user
    // access tokens' `JWT_ACCESS_SECRET` (TDD §9). Deliberately a plain `new JwtService(...)`
    // factory under the explicit `DEVICE_JWT_SERVICE` token — NOT `JwtModule.registerAsync(...)`
    // — because that would provide `JwtService` under the same ambient class token AuthModule's
    // own (exported) `JwtModule.registerAsync(...)` uses, and this module already imports
    // `AuthModule`. See `device-jwt.token.ts`'s doc comment for the exact bug two ambient
    // `JwtService` registrations caused once a consumer (`timelogs`) imported both modules
    // side by side. No `expiresIn` is set here — TDD §9: device tokens have no expiry claim,
    // revocation is by `currentTokenId`/`revokedAt` lookup, not JWT expiry.
    {
      provide: DEVICE_JWT_SERVICE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new JwtService({ secret: config.get<string>('DEVICE_JWT_SECRET', 'dev-device-secret-change-me') }),
    },
  ],
  exports: [DevicesService, DeviceAuthGuard],
})
export class DevicesModule {}
