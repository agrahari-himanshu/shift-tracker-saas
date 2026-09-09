import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CacheModule } from '@shift-tracker/cache';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { CompanySuspensionService } from '../common/tenant/company-suspension.service';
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
    // Declared locally too (same pattern as `RateLimiterService` above) — `DeviceAuthGuard`
    // is instantiated within THIS module's injector, since consumers reference it directly as
    // `@UseGuards(DeviceAuthGuard)` (e.g. `StaffModule`, which imports `DevicesModule` but not
    // `AuthModule`). A single re-exported provider from an imported module cannot be
    // re-exported by name without also being a local provider (Nest's `validateExportedProvider`
    // rule), so this stays a second, independent registration of the same stateless class
    // (it only wraps the globally-provided `PrismaService` — no state of its own, so a second
    // instance behaves identically to `AuthModule`'s).
    CompanySuspensionService,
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
  exports: [DevicesService, DeviceAuthGuard, CompanySuspensionService],
})
export class DevicesModule {}
