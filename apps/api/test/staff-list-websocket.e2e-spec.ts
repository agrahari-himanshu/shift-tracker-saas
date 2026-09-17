import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { io, Socket } from 'socket.io-client';

/**
 * TDD §15 & Frontend TDD §4.2 — Phase 2: Staff list real-time updates via WebSocket
 * Verifies (per TDD §10):
 * - Subscribe to `staff.updated` WebSocket event
 * - New staff creation triggers event + emits to restaurant room
 * - Staff update triggers event
 * - Cross-restaurant staff changes don't leak into other rooms
 * - Event payload includes staffId and restaurantId
 *
 * Note: WebSocket testing requires either a real Socket.io client connection or
 * mocking. This spec uses socket.io-client for a real integration test.
 */

/** Resolves with the next `event` payload emitted on `socket`, or rejects after `timeoutMs`. */
function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 3000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for "${event}" after ${timeoutMs}ms`));
    }, timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

/** Resolves once `socket` connects (or immediately if already connected). */
function waitForConnect(socket: Socket): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise<void>((resolve) => {
    socket.once('connect', () => resolve());
  });
}

/** Small delay used to assert a negative (no event received) without a fixed done() callback. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('staff-list-websocket (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signup(email: string, companyName: string) {
    const res = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName });
    const decoded = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64').toString());
    return {
      accessToken: res.body.accessToken as string,
      companyId: decoded.companyId as string,
      userId: decoded.sub as string,
    };
  }

  async function createRestaurant(accessToken: string, name: string) {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name,
        address: '123 Main St',
        timezone: 'America/New_York',
      });
    return res.body.id;
  }

  function connectSocket(accessToken: string): Socket {
    // `forceNew: true` / `transports: ['websocket']` / `reconnection: false` — see
    // `realtime-events.e2e-spec.ts`'s `connectSocket` doc comment: without `forceNew`,
    // socket.io-client multiplexes multiple `io(...)` calls onto one cached Manager/Engine.IO
    // connection, which caused intermittent event-delivery failures across tests in a file when
    // a prior test's socket was still tearing down.
    return io(`http://localhost:${(app.getHttpServer() as any).address().port}/realtime`, {
      auth: { token: accessToken },
      reconnection: false,
      transports: ['websocket'],
      forceNew: true,
    });
  }

  /** Real `join_restaurant` event, awaiting the gateway's own ack before proceeding — the
   * gateway only registers `@SubscribeMessage('join_restaurant')` (see
   * `apps/api/src/realtime/realtime.gateway.ts`); there is no `'join'` handler. */
  async function joinRestaurant(socket: Socket, restaurantId: string): Promise<void> {
    const ackPromise = waitForEvent<{ restaurantId: string }>(socket, 'join_restaurant_ack');
    socket.emit('join_restaurant', { restaurantId });
    await ackPromise;
  }

  describe('staff.updated event', () => {
    it('staff creation in restaurant emits event to restaurant room', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const socket = connectSocket(owner.accessToken);
      await waitForConnect(socket);
      await joinRestaurant(socket, restaurantId);

      const eventPromise = waitForEvent<any>(socket, 'staff.updated');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      const payload = await eventPromise;
      expect(payload.staffId).toBe(createRes.body.id);
      expect(payload.restaurantId).toBe(restaurantId);

      socket.disconnect();
    });

    it('staff update in restaurant emits event to restaurant room', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      const socket = connectSocket(owner.accessToken);
      await waitForConnect(socket);
      await joinRestaurant(socket, restaurantId);

      const eventPromise = waitForEvent<any>(socket, 'staff.updated');

      await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantId}/staff/${createRes.body.id}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'Jane Doe',
        })
        .expect(200);

      const payload = await eventPromise;
      expect(payload.staffId).toBe(createRes.body.id);
      expect(payload.restaurantId).toBe(restaurantId);

      socket.disconnect();
    });

    it('cross-restaurant staff changes do not leak into other rooms', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const socket1 = connectSocket(owner.accessToken);
      await waitForConnect(socket1);
      await joinRestaurant(socket1, restaurantId1);

      const events1: any[] = [];
      socket1.on('staff.updated', (payload: any) => {
        events1.push(payload);
      });

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId2}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      // Negative assertion: give the (wrong) room a real chance to receive the event before
      // asserting it didn't — no propagation delay tolerated on the positive-path tests above,
      // but a bounded wait is unavoidable here since we're proving an absence.
      await delay(500);
      expect(events1.length).toBe(0);

      socket1.disconnect();
    });

    it('multiple subscribers to same room receive event', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const socket1 = connectSocket(owner.accessToken);
      const socket2 = connectSocket(owner.accessToken);
      await Promise.all([waitForConnect(socket1), waitForConnect(socket2)]);
      await Promise.all([joinRestaurant(socket1, restaurantId), joinRestaurant(socket2, restaurantId)]);

      const event1Promise = waitForEvent<any>(socket1, 'staff.updated');
      const event2Promise = waitForEvent<any>(socket2, 'staff.updated');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      const [payload1, payload2] = await Promise.all([event1Promise, event2Promise]);
      expect(payload1.staffId).toBe(createRes.body.id);
      expect(payload2.staffId).toBe(createRes.body.id);

      socket1.disconnect();
      socket2.disconnect();
    });
  });

  describe('event payload contract (TDD §10)', () => {
    it('staff.updated payload includes staffId and restaurantId', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const socket = connectSocket(owner.accessToken);
      await waitForConnect(socket);
      await joinRestaurant(socket, restaurantId);

      const eventPromise = waitForEvent<any>(socket, 'staff.updated');

      const createRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({
          name: 'John Doe',
          pin: '1234',
        })
        .expect(201);

      const payload = await eventPromise;
      expect(payload).toHaveProperty('staffId');
      expect(payload).toHaveProperty('restaurantId');
      expect(payload.staffId).toBe(createRes.body.id);
      expect(payload.restaurantId).toBe(restaurantId);
      // Payload should NOT include full staff entity (thin payload per TDD §10)
      expect(payload.name).toBeUndefined();
      expect(payload.pin).toBeUndefined();

      socket.disconnect();
    });
  });
});
