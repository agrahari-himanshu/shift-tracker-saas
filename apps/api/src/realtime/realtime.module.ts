import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DevicesModule } from '../devices/devices.module';
import { RealtimeGateway } from './realtime.gateway';

/**
 * TDD §10 — Real-Time Gateway module.
 *
 * Imports `AuthModule` (for its exported `JwtModule` — the ambient `JwtService` bound to
 * `JWT_ACCESS_SECRET`, same one `JwtStrategy` uses for REST — and `AuthorizationService`) and
 * `DevicesModule` (for `DevicesService.verifyDeviceToken`, the same DB-backed check
 * `DeviceAuthGuard` runs for REST punch endpoints). Neither of those modules needs to import
 * this one back: domain services emit real-time events via the globally-registered
 * `EventEmitter2` (`EventEmitterModule.forRoot()` in `AppModule`) rather than injecting
 * `RealtimeGateway` directly, so there is no module import cycle to break with `forwardRef`.
 */
@Module({
  imports: [AuthModule, DevicesModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
