/**
 * TDD §9 — explicit DI token for the device-token-signing `JwtService` instance (secret =
 * `DEVICE_JWT_SECRET`, no `expiresIn`), distinct from the ambient `JwtService` class token.
 *
 * Bug this fixes: `AuthModule` both registers AND exports its own `JwtModule.registerAsync(...)`
 * (secret = `JWT_ACCESS_SECRET`, 15-minute `expiresIn`) for user access tokens. `DevicesModule`
 * imports `AuthModule` (for `JwtAuthGuard`/`TenantGuard`/`RolesGuard`/`AuthorizationService`)
 * *and* registers its own separate `JwtModule.registerAsync(...)` for device tokens — both
 * provide `JwtService` under the same bare class token. As long as `DevicesModule` was only
 * ever consumed on its own, Nest happened to resolve `DevicesService`'s `JwtService` injection
 * to its own local (device-secret) registration. That resolution silently flipped to
 * `AuthModule`'s (access-secret, 15-min-expiry) `JwtService` once `timelogs` started importing
 * both `AuthModule` and `DevicesModule` side by side (needed for its JWT-guarded admin routes
 * and device-token-guarded kiosk routes respectively) — device tokens started being signed
 * with the wrong secret and an unwanted expiry, so every kiosk punch immediately 401'd with
 * `InvalidDeviceTokenException` once `DeviceAuthGuard.verifyDeviceToken` tried to verify them
 * against `DEVICE_JWT_SECRET`.
 *
 * The fix: never rely on the ambient class token for a second, differently-configured
 * `JwtService` instance — bind it to an explicit, unambiguous provider token instead.
 */
export const DEVICE_JWT_SERVICE = 'DEVICE_JWT_SERVICE';
