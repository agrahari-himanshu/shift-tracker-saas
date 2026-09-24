import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthorizationService } from './authorization.service';
import { MfaController } from './mfa.controller';
import { MfaService } from './mfa.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { CompanySuspensionService } from '../common/tenant/company-suspension.service';
import { PlatformAdminGuard } from '../platform-admin/platform-admin.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { RateLimiterService } from '@shift-tracker/rate-limiter';
import { CacheModule } from '@shift-tracker/cache';
import { RestaurantManagerModule } from '../restaurants/restaurant-manager.module';

@Module({
  imports: [
    PassportModule,
    NotificationsModule,
    RestaurantManagerModule,
    CacheModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_EXPIRATION', '15m') as unknown as number,
        },
      }),
    }),
  ],
  controllers: [AuthController, MfaController],
  providers: [
    AuthService,
    AuthorizationService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    TenantGuard,
    CompanySuspensionService,
    PlatformAdminGuard,
    RateLimiterService,
    MfaService,
  ],
  exports: [
    AuthService,
    AuthorizationService,
    JwtAuthGuard,
    RolesGuard,
    TenantGuard,
    CompanySuspensionService,
    PlatformAdminGuard,
    RateLimiterService,
    JwtModule,
    MfaService,
  ],
})
export class AuthModule {}
