/**
 * WebSocket client wrapper for real-time events.
 * Uses Socket.io-client for connection management.
 * Event subscriptions and handlers are added per-context in Phase 1.
 */

import { io, Socket } from 'socket.io-client';

export interface WsClientConfig {
  url: string;
  getAuthToken?: () => string | null;
}

export class WsClient {
  private socket: Socket | null = null;
  private url: string;
  private getAuthToken: () => string | null;

  /**
   * Restaurant rooms this client currently considers itself joined to (i.e. the last
   * `join_restaurant` call for that id resolved via `join_restaurant_ack`). Socket.io drops
   * server-side room membership on every disconnect — including a transient reconnect — so this
   * set is replayed against `join_restaurant` again on the socket's `connect` event (which fires
   * for the *first* connect too, when the set is simply empty) to re-establish room membership
   * after a reconnect without any restaurant-scoped hook having to notice the reconnect itself.
   */
  private joinedRestaurantIds = new Set<string>();

  /**
   * Per-restaurant join bookkeeping, keyed by `restaurantId`. This is what lets any number of
   * independent hook consumers (`useStaffManagement`, `useTimeTracking`, `useShiftManagement`,
   * and future callers) share one room without stepping on each other:
   *
   * - `refCount` — how many outstanding `joinRestaurant(id)` calls haven't been matched by a
   *   `leaveRestaurant(id)` yet. The actual `join_restaurant` emit only happens on the 0→1
   *   transition; the actual `leave_restaurant` emit only happens when the count reaches 0.
   * - `generation` — bumped by `leaveRestaurant(id)` whenever `refCount` reaches 0. A
   *   `joinRestaurant(id)` call captures the generation at call time; when its `emitJoin` ack
   *   resolves, it only mutates `joinedRestaurantIds` if its captured generation still matches
   *   the current one. This is what prevents a late-arriving ack for a join that was since
   *   superseded by a full leave from incorrectly re-adding the id to `joinedRestaurantIds`.
   * - `joinPromise` — the in-flight `emitJoin` promise for the current generation, if any, so
   *   concurrent `joinRestaurant(id)` calls that arrive while a join is still pending share the
   *   same ack rather than emitting a redundant `join_restaurant`.
   */
  private roomState = new Map<
    string,
    { refCount: number; generation: number; joinPromise: Promise<void> | null }
  >();

  private getRoomState(restaurantId: string) {
    let state = this.roomState.get(restaurantId);
    if (!state) {
      state = { refCount: 0, generation: 0, joinPromise: null };
      this.roomState.set(restaurantId, state);
    }
    return state;
  }

  constructor(config: WsClientConfig) {
    this.url = config.url;
    this.getAuthToken = config.getAuthToken || (() => null);
  }

  /**
   * Connect to WebSocket server.
   * Injects auth token into connection query.
   */
  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    const token = this.getAuthToken();
    this.socket = io(this.url, {
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    // Fires on the initial connect and again after every reconnect. Re-join every room this
    // client previously joined — the gateway's `handleDisconnect` relies on Socket.io's own
    // room cleanup on disconnect, so a reconnected socket starts in no restaurant rooms at all.
    this.socket.on('connect', () => {
      for (const restaurantId of this.joinedRestaurantIds) {
        this.emitJoin(restaurantId).catch((err) => {
          console.warn(`Failed to re-join restaurant room "${restaurantId}" after reconnect.`, err);
        });
      }
    });
  }

  /**
   * Disconnect from WebSocket server.
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.joinedRestaurantIds.clear();
  }

  /**
   * Wait for the current socket to be connected. Resolves immediately if already connected;
   * otherwise resolves on the next `connect` event. Rejects if `connect()` was never called.
   */
  private waitForConnection(): Promise<Socket> {
    const socket = this.socket;
    if (!socket) {
      return Promise.reject(new Error('WebSocket not connected. Call connect() first.'));
    }
    if (socket.connected) {
      return Promise.resolve(socket);
    }
    return new Promise((resolve) => {
      socket.once('connect', () => resolve(socket));
    });
  }

  /**
   * Emits `join_restaurant` and resolves/rejects based on the gateway's `join_restaurant_ack` /
   * `join_restaurant_error` response (see `RealtimeGateway.onJoinRestaurant`) — matched by
   * `restaurantId` so acks/errors for a different in-flight join don't cross-resolve this one.
   * Does not track membership in `joinedRestaurantIds` itself; callers (`joinRestaurant` and the
   * `connect` reconnect-replay above) decide whether/when to record it.
   */
  private emitJoin(restaurantId: string): Promise<void> {
    return this.waitForConnection().then(
      (socket) =>
        new Promise<void>((resolve, reject) => {
          const handleAck = (payload: { restaurantId: string }) => {
            if (payload.restaurantId !== restaurantId) return;
            cleanup();
            resolve();
          };
          const handleError = (payload: { restaurantId?: string; errorCode: string }) => {
            if (payload.restaurantId !== restaurantId) return;
            cleanup();
            reject(new Error(`join_restaurant failed for "${restaurantId}": ${payload.errorCode}`));
          };
          const cleanup = () => {
            socket.off('join_restaurant_ack', handleAck);
            socket.off('join_restaurant_error', handleError);
          };
          socket.on('join_restaurant_ack', handleAck);
          socket.on('join_restaurant_error', handleError);
          socket.emit('join_restaurant', { restaurantId });
        }),
    );
  }

  /**
   * Join a restaurant's real-time room so this socket starts receiving that restaurant's
   * broadcast events (`staff.updated`, `shift.published`, `timelog.*`, `device.revoked`,
   * `schedule.ai_job.*`) — see `RealtimeGateway.onJoinRestaurant`'s doc comment for the full
   * authorization contract this mirrors (tenant-scoped 404-not-403, then
   * `AuthorizationService.canAccessRestaurant`).
   *
   * If the socket isn't connected yet (e.g. this is called immediately after `connect()`, before
   * the handshake completes), the join is queued until the `connect` event fires rather than
   * rejecting outright — the common case for a restaurant-scoped hook mounting right after login.
   *
   * Safe to call concurrently, and independently, from multiple hooks for the same
   * `restaurantId` (e.g. `useStaffManagement` + `useTimeTracking` both scoped to one
   * restaurant): membership is reference-counted per id, so `join_restaurant` is only actually
   * emitted on the 0→1 transition, and every caller's promise resolves once that shared ack
   * lands.
   */
  joinRestaurant(restaurantId: string): Promise<void> {
    const state = this.getRoomState(restaurantId);
    state.refCount += 1;

    if (this.joinedRestaurantIds.has(restaurantId)) {
      // Another consumer already holds this room joined; nothing to emit.
      return Promise.resolve();
    }

    if (state.joinPromise) {
      // A join for this id is already in flight (from another concurrent caller); share it
      // instead of emitting a redundant `join_restaurant`.
      return state.joinPromise;
    }

    const generation = state.generation;
    const joinPromise = this.emitJoin(restaurantId).then(() => {
      // Only record membership if this call's generation is still the current one for this id
      // (i.e. it wasn't superseded by a `leaveRestaurant(id)` that dropped refCount to 0 while
      // this ack was still in flight) and something still wants the room joined.
      if (state.generation === generation && state.refCount > 0) {
        this.joinedRestaurantIds.add(restaurantId);
      }
    });
    state.joinPromise = joinPromise;
    joinPromise.finally(() => {
      if (state.joinPromise === joinPromise) {
        state.joinPromise = null;
      }
    });
    return joinPromise;
  }

  /**
   * Leave a restaurant's real-time room. The gateway treats `leave_restaurant` as a fire-and-
   * forget no-op with no ack/error response (`RealtimeGateway.onLeaveRestaurant`) — leaving a
   * room this socket was never in, or was never authorized to join, is a no-op in Socket.io
   * itself — so this resolves once the event has been emitted rather than waiting on any
   * server response.
   *
   * Reference-counted to match `joinRestaurant`: only decrements. `leave_restaurant` is only
   * actually emitted (and `joinedRestaurantIds` only updated) once the count reaches 0 — i.e.
   * once every concurrent caller for this id has left. Reaching 0 also bumps this id's
   * generation, which invalidates any `joinRestaurant(id)` call still awaiting its ack so a
   * late-arriving join acknowledgment can't resurrect membership this call just gave up.
   */
  leaveRestaurant(restaurantId: string): Promise<void> {
    const state = this.roomState.get(restaurantId);
    if (!state || state.refCount === 0) {
      return Promise.resolve();
    }

    state.refCount -= 1;
    if (state.refCount > 0) {
      // Other consumers still hold this room joined.
      return Promise.resolve();
    }

    state.generation += 1;
    state.joinPromise = null;
    this.joinedRestaurantIds.delete(restaurantId);
    if (this.socket?.connected) {
      this.socket.emit('leave_restaurant', { restaurantId });
    }
    return Promise.resolve();
  }

  /**
   * Subscribe to a WebSocket event.
   * @param event - Event name (e.g., 'staff.updated', 'shift.published')
   * @param handler - Callback to invoke when event is received
   */
  on<T = unknown>(event: string, handler: (payload: T) => void): void {
    if (!this.socket) {
      console.warn('WebSocket not connected. Call connect() first.');
      return;
    }
    this.socket.on(event, handler);
  }

  /**
   * Unsubscribe from a WebSocket event.
   * @param event - Event name
   * @param handler - Callback to remove
   */
  off<T = unknown>(event: string, handler?: (payload: T) => void): void {
    if (!this.socket) {
      return;
    }
    if (handler) {
      this.socket.off(event, handler);
    } else {
      this.socket.off(event);
    }
  }

  /**
   * Check if connected to WebSocket server.
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}
