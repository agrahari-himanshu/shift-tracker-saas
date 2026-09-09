import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import type { Server, Socket } from 'socket.io';
import { DevicesService } from '../devices/devices.service';
import { AuthorizationService } from '../auth/authorization.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { getStaticCorsOptions } from '../common/config/cors';
import type { AccessTokenPayload } from '../auth/strategies/jwt.strategy';
import {
  REALTIME_EVENTS,
  type StaffUpdatedPayload,
  type ShiftPublishedPayload,
  type TimeLogUpdatedPayload,
  type TimeLogAbandonedAlertPayload,
  type TimeLogWeeklyCapAlertPayload,
  type DeviceRevokedPayload,
  type ScheduleAiJobCompletedPayload,
  type ScheduleAiJobFailedPayload,
} from './realtime.events';

/**
 * Thin, socket-local auth context (never a full entity) attached to `socket.data` by the
 * handshake middleware in `afterInit` below. Mirrors `DeviceAuthGuard`'s `req.device`/
 * `TenantGuard`'s `req.user` shapes for the two token kinds this gateway accepts.
 */
type SocketAuthContext =
  | { kind: 'device'; companyId: string; restaurantId: string; deviceId: string }
  | { kind: 'user'; userId: string; companyId?: string; role?: string; isPlatformAdmin: boolean };

function restaurantRoom(restaurantId: string): string {
  return `restaurant:${restaurantId}`;
}

/**
 * TDD §10 — Real-Time Gateway. One `/realtime` namespace, rooms named
 * `restaurant:<restaurantId>`.
 *
 * Auth happens in a Socket.io namespace middleware (`server.use(...)`, registered in
 * `afterInit`) rather than inside `handleConnection` — a namespace middleware can call
 * `next(new Error(...))` to reject the handshake itself ("reject the connection if invalid"),
 * whereas by the time `handleConnection` runs the socket has already completed its handshake.
 * It reuses this app's existing token verification exactly like the two REST guards it mirrors:
 *  - `DevicesService.verifyDeviceToken` (same DB-backed `currentTokenId`/`revokedAt` check
 *    `DeviceAuthGuard` runs — signature validity alone is never sufficient, TDD §9) for kiosk
 *    device tokens.
 *  - `JwtService.verifyAsync` against `JWT_ACCESS_SECRET` (same secret/strategy `JwtStrategy`
 *    verifies REST requests against) for admin/manager user access tokens.
 *
 * A kiosk (device-token) connection auto-joins its own `restaurant:<restaurantId>` room at
 * connect time, straight from the token's DB-verified `restaurantId` — there's exactly one
 * restaurant a kiosk device can ever mean. An admin/manager (user-token) connection does NOT
 * auto-join anything: TDD §10 says such users "join one room per restaurant they're currently
 * viewing, tracked client-side," but a user access token carries no `restaurantId` claim at all
 * (`AccessTokenPayload` only carries `companyId`/`role`) — there is nothing to auto-join from.
 * See `onJoinRestaurant`'s doc comment for the room-join contract this gateway exposes instead,
 * which is this file's one interim design call not fully dictated by TDD §10 (flagged in the
 * implementation report).
 */
@WebSocketGateway({ namespace: 'realtime', cors: getStaticCorsOptions() })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly devicesService: DevicesService,
    private readonly authorizationService: AuthorizationService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('RealtimeGateway');
  }

  afterInit(server: Server): void {
    server.use(async (socket: Socket, next: (err?: Error) => void) => {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) {
        next(new Error('Missing auth token.'));
        return;
      }

      // Try device token first (kiosk) — cheap to attempt: a user-issued JWT simply fails
      // signature verification against `DEVICE_JWT_SECRET` before any DB lookup happens.
      try {
        const device = await this.devicesService.verifyDeviceToken(token);
        (socket.data as SocketAuthContext) = {
          kind: 'device',
          companyId: device.companyId,
          restaurantId: device.restaurantId,
          deviceId: device.id,
        };
        next();
        return;
      } catch {
        // Not a valid device token — fall through and try it as a user access token.
      }

      try {
        const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
          secret: this.config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
        });
        if (!payload.companyId && !payload.isPlatformAdmin) {
          next(new Error('Invalid token.'));
          return;
        }
        (socket.data as SocketAuthContext) = {
          kind: 'user',
          userId: payload.sub,
          companyId: payload.companyId,
          role: payload.role,
          isPlatformAdmin: payload.isPlatformAdmin ?? false,
        };
        next();
      } catch {
        next(new Error('Invalid or expired token.'));
      }
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    const ctx = client.data as SocketAuthContext | undefined;
    if (!ctx) {
      // Should be unreachable — the handshake middleware above rejects before a socket with no
      // `socket.data` set ever reaches here — but fail closed rather than leave a room-less,
      // unidentified socket connected.
      client.disconnect(true);
      return;
    }

    if (ctx.kind === 'device') {
      await client.join(restaurantRoom(ctx.restaurantId));
    }
    // 'user' sockets (admin/manager) auto-join nothing — see class doc comment.
  }

  handleDisconnect(): void {
    // Socket.io removes a disconnected socket from all of its rooms automatically; nothing
    // else to clean up here.
  }

  /**
   * `join_restaurant` / `leave_restaurant` — the room-join mechanism TDD §10 says the client
   * needs for admin/manager users who view more than one restaurant ("tracked client-side").
   * TDD §10 doesn't specify the exact event name/contract for this — this is this file's one
   * interim design decision, not dictated by the doc. It's a small enough piece of wiring
   * (symmetric join/leave, same authorization check the REST layer already has) that it didn't
   * seem to warrant a product-owner escalation on its own, but if `packages/api-client`'s
   * `WsClient` consumer (a separate, out-of-scope follow-up per this task's instructions) ends
   * up needing a different contract, that's the seam to revisit.
   *
   * Fail-closed exactly like the REST layer: a device-token socket may not call this at all
   * (kiosks have exactly one restaurant, already auto-joined); a user-token socket may only
   * join a room for a restaurant that (a) actually belongs to their own `companyId` — checked
   * via the ordinary tenant-scoped `PrismaService` inside `runWithTenantContext`, so a
   * cross-tenant `restaurantId` simply doesn't resolve, mirroring the 404-not-403 non-disclosure
   * rule — and (b) `AuthorizationService.canAccessRestaurant` actually grants (OWNER: any
   * restaurant in the company; MANAGER: only their own `RestaurantManager` assignments).
   * `PLATFORM_ADMIN` tokens carry no `companyId` and are never granted a restaurant room here —
   * TDD §10/FDD's platform-admin surface (cross-tenant company list, suspend/reinstate, audit
   * log) never describes a restaurant-level real-time need for that role, so the safe default
   * is to deny rather than invent cross-tenant access nothing in the docs asked for.
   */
  @SubscribeMessage('join_restaurant')
  async onJoinRestaurant(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { restaurantId?: string },
  ): Promise<void> {
    const ctx = client.data as SocketAuthContext;
    const restaurantId = body?.restaurantId;

    if (ctx.kind !== 'user' || !restaurantId || typeof restaurantId !== 'string') {
      client.emit('join_restaurant_error', { restaurantId, errorCode: 'FORBIDDEN' });
      return;
    }

    const authorized = await this.canJoinRestaurant(ctx, restaurantId);
    if (!authorized) {
      client.emit('join_restaurant_error', { restaurantId, errorCode: 'NOT_FOUND' });
      return;
    }

    await client.join(restaurantRoom(restaurantId));
    client.emit('join_restaurant_ack', { restaurantId });
  }

  @SubscribeMessage('leave_restaurant')
  async onLeaveRestaurant(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { restaurantId?: string },
  ): Promise<void> {
    const restaurantId = body?.restaurantId;
    if (!restaurantId || typeof restaurantId !== 'string') return;
    // Leaving a room a socket was never in (or was never authorized to join) is a no-op in
    // Socket.io — no separate authorization check is needed to leave.
    await client.leave(restaurantRoom(restaurantId));
  }

  private async canJoinRestaurant(
    ctx: { userId: string; companyId?: string; role?: string; isPlatformAdmin: boolean },
    restaurantId: string,
  ): Promise<boolean> {
    if (!ctx.companyId) return false; // PLATFORM_ADMIN or malformed token — deny, see doc comment.

    return runWithTenantContext({ companyId: ctx.companyId, userId: ctx.userId, role: ctx.role }, async () => {
      // Tenant-scoped middleware injects `WHERE companyId = :companyId` — a cross-tenant
      // restaurantId simply won't be found, same as every REST 404-not-403 lookup.
      const restaurant = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
      if (!restaurant) return false;

      return this.authorizationService.canAccessRestaurant(
        { userId: ctx.userId, companyId: ctx.companyId, role: ctx.role, isPlatformAdmin: ctx.isPlatformAdmin },
        restaurantId,
      );
    });
  }

  // ---- Domain event -> Socket.io broadcast (TDD §10's event table) ----
  //
  // Each handler listens for the internal `EventEmitter2` event a domain service fires (see
  // `REALTIME_EVENTS`'s doc comment for why the string is shared with the outward Socket.io
  // event name) and re-broadcasts the identical thin-ID payload to that restaurant's room via
  // the Redis-adapter-backed `this.server` — TDD §10: "any Nest instance can emit regardless of
  // which instance holds the originating WebSocket connection." Domain services never touch
  // `this.server` directly; they only depend on `EventEmitter2`, which keeps them decoupled
  // from this gateway (no module import cycle between e.g. `devices` <-> `realtime`).
  //
  // `EventEmitterModule.forRoot()` has no error containment configured, and `eventemitter2`
  // invokes listeners synchronously with no try/catch of its own — an uncaught throw here would
  // propagate straight back through the emitting domain service's `.emit()` call and fail an
  // already-committed REST write. Each handler below is therefore this module's own choke point:
  // catch and log, never rethrow. A broadcast is a best-effort "something changed, go check"
  // signal (TDD §10) — losing one is strictly better than failing the write that triggered it.

  @OnEvent(REALTIME_EVENTS.STAFF_UPDATED)
  handleStaffUpdated(payload: StaffUpdatedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.STAFF_UPDATED, payload);
    } catch (err) {
      this.logger.error({ err, event: REALTIME_EVENTS.STAFF_UPDATED }, 'Failed to broadcast realtime event');
    }
  }

  @OnEvent(REALTIME_EVENTS.SHIFT_PUBLISHED)
  handleShiftPublished(payload: ShiftPublishedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.SHIFT_PUBLISHED, payload);
    } catch (err) {
      this.logger.error({ err, event: REALTIME_EVENTS.SHIFT_PUBLISHED }, 'Failed to broadcast realtime event');
    }
  }

  @OnEvent(REALTIME_EVENTS.TIMELOG_UPDATED)
  handleTimeLogUpdated(payload: TimeLogUpdatedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.TIMELOG_UPDATED, payload);
    } catch (err) {
      this.logger.error({ err, event: REALTIME_EVENTS.TIMELOG_UPDATED }, 'Failed to broadcast realtime event');
    }
  }

  @OnEvent(REALTIME_EVENTS.TIMELOG_ABANDONED_ALERT)
  handleTimeLogAbandonedAlert(payload: TimeLogAbandonedAlertPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.TIMELOG_ABANDONED_ALERT, payload);
    } catch (err) {
      this.logger.error(
        { err, event: REALTIME_EVENTS.TIMELOG_ABANDONED_ALERT },
        'Failed to broadcast realtime event',
      );
    }
  }

  @OnEvent(REALTIME_EVENTS.TIMELOG_WEEKLY_CAP_ALERT)
  handleTimeLogWeeklyCapAlert(payload: TimeLogWeeklyCapAlertPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.TIMELOG_WEEKLY_CAP_ALERT, payload);
    } catch (err) {
      this.logger.error(
        { err, event: REALTIME_EVENTS.TIMELOG_WEEKLY_CAP_ALERT },
        'Failed to broadcast realtime event',
      );
    }
  }

  @OnEvent(REALTIME_EVENTS.DEVICE_REVOKED)
  handleDeviceRevoked(payload: DeviceRevokedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.DEVICE_REVOKED, payload);
    } catch (err) {
      this.logger.error({ err, event: REALTIME_EVENTS.DEVICE_REVOKED }, 'Failed to broadcast realtime event');
    }
  }

  @OnEvent(REALTIME_EVENTS.SCHEDULE_AI_JOB_COMPLETED)
  handleScheduleAiJobCompleted(payload: ScheduleAiJobCompletedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.SCHEDULE_AI_JOB_COMPLETED, payload);
    } catch (err) {
      this.logger.error(
        { err, event: REALTIME_EVENTS.SCHEDULE_AI_JOB_COMPLETED },
        'Failed to broadcast realtime event',
      );
    }
  }

  @OnEvent(REALTIME_EVENTS.SCHEDULE_AI_JOB_FAILED)
  handleScheduleAiJobFailed(payload: ScheduleAiJobFailedPayload): void {
    try {
      this.server.to(restaurantRoom(payload.restaurantId)).emit(REALTIME_EVENTS.SCHEDULE_AI_JOB_FAILED, payload);
    } catch (err) {
      this.logger.error(
        { err, event: REALTIME_EVENTS.SCHEDULE_AI_JOB_FAILED },
        'Failed to broadcast realtime event',
      );
    }
  }
}
