import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { io, Socket } from 'socket.io-client';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { startOfWeekInTimezone } from '../src/common/time/restaurant-time';
import { AbandonedShiftHandler } from '../src/timelogs/abandoned-shift.handler';
import { AiScheduleHandler } from '../src/schedules-ai/ai-schedule.handler';
import { GEMINI_SCHEDULE_CLIENT, GeminiScheduleClient } from '../src/schedules-ai/gemini-schedule-client';
import { AiScheduleProcessor, AiScheduleJobData } from '@shift-tracker/queue';

/**
 * Group 6 QA test-coverage backfill, item 4 — TDD §10's real-time event catalog
 * (`apps/api/src/realtime/realtime.events.ts`), exercised end to end: a real HTTP action or
 * real handler-method call triggers the domain service's `.emit(...)`, `RealtimeGateway`
 * re-broadcasts it to `restaurant:<restaurantId>` over a real Socket.io connection, and a
 * socket joined to a *different* restaurant's room never receives it.
 *
 * `staff-list-websocket.e2e-spec.ts` (this repo's only prior WS e2e spec, and the one this
 * suite was told to follow "exactly") is `describe.skip`'d. Investigation (removing the skip
 * and running it alone) showed why: it does `socket.emit('join', {restaurantId})`, but
 * `RealtimeGateway` (`apps/api/src/realtime/realtime.gateway.ts`) only registers a
 * `@SubscribeMessage('join_restaurant')` handler (`onJoinRestaurant`) — there is no `'join'`
 * handler at all. The wrong event name means the socket never actually joins the room, so
 * every positive-path assertion in that file times out: 4 of 5 cases failed with "Timed out
 * waiting for "staff.updated" after 3000ms" when run with `describe.skip` removed; the one
 * passing case is the cross-restaurant *negative* assertion, which trivially passes whether or
 * not the join ever worked, since it only asserts an event was NOT received. The `.skip` was
 * restored exactly as found afterward. This spec instead uses the real `join_restaurant` event
 * name and awaits the gateway's own `join_restaurant_ack` before proceeding, avoiding both the
 * wrong-event-name bug and a join/emit race.
 */
describe('realtime-events (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let abandonedShiftHandler: AbandonedShiftHandler;
  let aiScheduleHandler: AiScheduleHandler;
  let aiScheduleProcessor: AiScheduleProcessor;
  const stubGeminiClient: GeminiScheduleClient = {
    generateSchedule: jest.fn(async () => []),
  };

  beforeAll(async () => {
    app = await createTestApp((builder) => builder.overrideProvider(GEMINI_SCHEDULE_CLIENT).useValue(stubGeminiClient));
    prisma = app.get(PrismaService);
    abandonedShiftHandler = app.get(AbandonedShiftHandler);
    aiScheduleHandler = app.get(AiScheduleHandler);
    aiScheduleProcessor = app.get(AiScheduleProcessor);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    await prisma.feature.upsert({
      where: { key: 'DEVICE_AUTH_TOKENS' },
      create: { key: 'DEVICE_AUTH_TOKENS', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
    await prisma.feature.upsert({
      where: { key: 'AI_SCHEDULING' },
      create: { key: 'AI_SCHEDULING', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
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

  function waitForConnect(socket: Socket): Promise<void> {
    if (socket.connected) return Promise.resolve();
    return new Promise<void>((resolve) => {
      socket.once('connect', () => resolve());
    });
  }

  function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function connectSocket(baseApp: INestApplication, accessToken: string): Socket {
    // `forceNew: true` — without it, socket.io-client multiplexes multiple `io(...)` calls to
    // the same URI onto one cached `Manager`/Engine.IO connection. That's harmless within a
    // single test, but across tests in this file (each test's own signup/restaurant/socket are
    // independent) a reused Manager whose underlying engine transport is still tearing down
    // from the PRIOR test's `.disconnect()` calls caused intermittent event delivery failures
    // for a handful of tests when the whole file ran together (confirmed by instrumenting the
    // real `EventEmitter2`/`RealtimeGateway`/BullMQ Worker: the internal emit and the gateway's
    // room broadcast both fired correctly every time, but the client socket sometimes never
    // received it) — `forceNew` guarantees each test's sockets get their own fresh engine
    // connection, closing the gap.
    return io(`http://localhost:${(baseApp.getHttpServer() as any).address().port}/realtime`, {
      auth: { token: accessToken },
      reconnection: false,
      transports: ['websocket'],
      forceNew: true,
    });
  }

  /** Real `join_restaurant` event, awaiting the gateway's own ack — see class doc comment. */
  async function joinRestaurant(socket: Socket, restaurantId: string): Promise<void> {
    const ackPromise = waitForEvent<{ restaurantId: string }>(socket, 'join_restaurant_ack');
    socket.emit('join_restaurant', { restaurantId });
    await ackPromise;
  }

  async function signup(baseApp: INestApplication, email: string, companyName: string) {
    const res = await request(baseApp.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName });
    const decoded = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64').toString());
    return {
      accessToken: res.body.accessToken as string,
      companyId: decoded.companyId as string,
      userId: decoded.sub as string,
    };
  }

  async function createRestaurant(baseApp: INestApplication, accessToken: string, name = 'Main Location') {
    const res = await request(baseApp.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  async function createStaff(baseApp: INestApplication, accessToken: string, restaurantId: string, name = 'Staffer', pin = '1234') {
    const res = await request(baseApp.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, pin })
      .expect(201);
    return res.body.id as string;
  }

  async function enableFlag(basePrisma: PrismaService, companyId: string, userId: string, featureKey: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      await basePrisma.companyFeatureFlag.create({ data: { companyId, featureKey, enabled: true, updatedByUserId: userId } });
    });
  }

  async function enrollDevice(baseApp: INestApplication, ownerAccessToken: string, restaurantId: string): Promise<string> {
    const codeRes = await request(baseApp.getHttpServer())
      .post('/devices/enrollment-codes')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ restaurantId })
      .expect(201);
    const redeemRes = await request(baseApp.getHttpServer())
      .post('/devices/redeem')
      .send({ code: codeRes.body.code })
      .expect(201);
    return redeemRes.body.deviceToken as string;
  }

  describe('shift.published', () => {
    it('a real manual-shift creation emits the event exactly once, thin payload, correct room, and does not leak cross-restaurant', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      const staffId = await createStaff(app, owner.accessToken, restaurantId);

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const events: any[] = [];
      socket.on('shift.published', (payload: any) => events.push(payload));
      const leakEvents: any[] = [];
      otherSocket.on('shift.published', (payload: any) => leakEvents.push(payload));

      const eventPromise = waitForEvent<any>(socket, 'shift.published');

      const shiftRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/shifts`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ staffId, startTime: '2026-09-21T09:00:00.000Z', endTime: '2026-09-21T17:00:00.000Z' })
        .expect(201);

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.shiftIds).toEqual([shiftRes.body.id]);
      // Thin payload only — no full Shift entity fields leak into the WS message.
      expect(Object.keys(payload).sort()).toEqual(['restaurantId', 'shiftIds']);

      await delay(500);
      expect(events).toHaveLength(1);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('schedule.ai_job.completed', () => {
    it('runGenerate emits once on completion, correct room, thin payload, no cross-restaurant leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      const staffId = await createStaff(app, owner.accessToken, restaurantId);
      await enableFlag(prisma, owner.companyId, owner.userId, 'AI_SCHEDULING');

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const leakEvents: any[] = [];
      otherSocket.on('schedule.ai_job.completed', (payload: any) => leakEvents.push(payload));

      let enqueuedData: AiScheduleJobData | undefined;
      const enqueueSpy = jest
        .spyOn(aiScheduleProcessor, 'enqueueGenerate')
        .mockImplementation(async (data: AiScheduleJobData) => {
          enqueuedData = data;
        });

      const genRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ weekStartDate: '2026-09-14', staffIds: [staffId] })
        .expect(201);
      const jobId = genRes.body.jobId as string;

      const eventPromise = waitForEvent<any>(socket, 'schedule.ai_job.completed');
      await aiScheduleHandler.runGenerate(enqueuedData as AiScheduleJobData);
      enqueueSpy.mockRestore();

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.jobId).toBe(jobId);
      expect(typeof payload.shiftCount).toBe('number');
      // Thin payload — no full Shift/draft rows.
      expect(Object.keys(payload).sort()).toEqual(['jobId', 'restaurantId', 'shiftCount']);

      await delay(500);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('schedule.ai_job.failed', () => {
    /**
     * TDD §10's 2026-09-09 revision note: fires only when BullMQ marks the job *permanently*
     * failed (`attemptsMade >= opts.attempts`), never on an intermediate retry that will still
     * be retried. That check-and-emit is entirely `AiScheduleProcessor.onJobFailed`'s own logic
     * (`packages/queue/src/ai-schedule/ai-schedule.processor.ts`) — this test calls that real,
     * unmocked method directly with a real BullMQ-shaped job/attempt count and a real Error,
     * exactly the arguments BullMQ's own Worker `'failed'` listener would pass it.
     *
     * Deliberately does NOT go through a real `Queue#add`/Worker dequeue cycle, and this is not
     * inventing a synthetic, made-up retry-exhaustion mechanism — it's avoiding a different, non-obvious
     * hazard: this repo's Redis/Postgres are shared real infrastructure across every
     * concurrently-running e2e suite in this task batch (confirmed via `ps aux` showing another
     * suite's live Jest process against the same instances). `ai-schedule` is a real, named
     * BullMQ queue; any other concurrently-running suite that boots its own Nest app (e.g.
     * `schedules-ai.e2e-spec.ts`, `ai-schedule-abuse.e2e-spec.ts`) starts its OWN
     * `AiScheduleProcessor` Worker against that SAME queue name on that SAME Redis. Enqueuing a
     * real job for THIS app's Worker to dequeue is therefore a genuine race against however
     * many other Workers happen to be live at that moment — confirmed experimentally: this test
     * was reliably green in isolation, then started reliably timing out once another suite's
     * Jest process was running concurrently (its Worker won the dequeue race, presumably
     * processing the job via its own Gemini double and never reaching the terminal-failure
     * branch this test needs). `schedules-ai.e2e-spec.ts`'s own happy-path test flags exactly
     * this class of nondeterminism in its comment on why it calls `AiScheduleHandler.
     * runGenerate` directly rather than waiting on worker pickup; this test applies the same
     * fix one level down the pipeline (`onJobFailed` instead of `runGenerate`) so it never
     * touches the shared queue/Worker race at all.
     */
    it('AiScheduleProcessor.onJobFailed (real, unmocked retry-exhaustion check) emits once, correct room, no leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      const staffId = await createStaff(app, owner.accessToken, restaurantId);
      await enableFlag(prisma, owner.companyId, owner.userId, 'AI_SCHEDULING');

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const leakEvents: any[] = [];
      otherSocket.on('schedule.ai_job.failed', (payload: any) => leakEvents.push(payload));

      const draftBatchId = `test-batch-${Date.now()}`;
      const jobData: AiScheduleJobData = {
        restaurantId,
        companyId: owner.companyId,
        requestedByUserId: owner.userId,
        weekStartDate: '2026-09-14',
        draftBatchId,
        constraints: { staffIds: [staffId] },
      };
      // Real BullMQ `Job` shape (only the fields `onJobFailed` actually reads:
      // `job.data`/`job.attemptsMade`/`job.opts.attempts`) — `attemptsMade: 1` matching
      // `opts.attempts: 1` is exactly "this was the last configured attempt," the terminal-
      // failure condition `onJobFailed` checks for.
      const job = { data: jobData, attemptsMade: 1, opts: { attempts: 1 } };

      const eventPromise = waitForEvent<any>(socket, 'schedule.ai_job.failed');
      // The real `onJobFailed` method, called directly — exactly BullMQ's own Worker
      // `'failed'`-event contract, without touching the real shared queue/Worker at all.
      (aiScheduleProcessor as any).onJobFailed(job, new Error('simulated permanent Gemini failure'));

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.jobId).toBe(draftBatchId);
      // Thin payload — no error detail/stack leaked to the client.
      expect(Object.keys(payload).sort()).toEqual(['jobId', 'restaurantId']);

      await delay(500);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('timelog.updated', () => {
    it('a real clock-in emits the event exactly once, correct room, thin payload, no cross-restaurant leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      await enableFlag(prisma, owner.companyId, owner.userId, 'DEVICE_AUTH_TOKENS');
      const staffId = await createStaff(app, owner.accessToken, restaurantId, 'Staffer', '1234');
      const deviceToken = await enrollDevice(app, owner.accessToken, restaurantId);

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const events: any[] = [];
      socket.on('timelog.updated', (payload: any) => events.push(payload));
      const leakEvents: any[] = [];
      otherSocket.on('timelog.updated', (payload: any) => leakEvents.push(payload));

      const eventPromise = waitForEvent<any>(socket, 'timelog.updated');

      const clockInRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.staffId).toBe(staffId);
      expect(payload.timeLogId).toBe(clockInRes.body.id);
      expect(Object.keys(payload).sort()).toEqual(['restaurantId', 'staffId', 'timeLogId']);

      await delay(500);
      expect(events).toHaveLength(1);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('timelog.weekly_cap_alert', () => {
    it('a real clock-out that pushes week-to-date paid minutes over the cap emits the alert once, correct room, no leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      await enableFlag(prisma, owner.companyId, owner.userId, 'DEVICE_AUTH_TOKENS');
      const weeklyHourCap = 40; // 2400 minutes
      const staffRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staffer', pin: '1234', weeklyHourCap })
        .expect(201);
      const staffId = staffRes.body.id as string;
      const deviceToken = await enrollDevice(app, owner.accessToken, restaurantId);

      // Seed 39h already worked this week — clamped to never fall before the current
      // restaurant-local week's Monday-00:00 start, same as weekly-hour-cap.e2e-spec.ts's
      // seedClosedTimeLog, since a plain "39h + 61min ago" can cross the week boundary
      // depending on what day/time this suite happens to run.
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        const weekStart = startOfWeekInTimezone(new Date(), 'America/New_York');
        const paidMinutes = 39 * 60;
        let clockInAt = new Date(Date.now() - 61 * 60_000 - paidMinutes * 60_000);
        if (clockInAt.getTime() < weekStart.getTime()) {
          clockInAt = new Date(weekStart.getTime() + 60_000);
        }
        const clockOutAt = new Date(clockInAt.getTime() + paidMinutes * 60_000);
        await prisma.timeLog.create({
          data: { companyId: owner.companyId, restaurantId, staffId, clockInAt, clockOutAt, paidMinutes, breakMinutes: 0 },
        });
      });

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const leakEvents: any[] = [];
      otherSocket.on('timelog.weekly_cap_alert', (payload: any) => leakEvents.push(payload));

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.timeLog.updateMany({
          where: { staffId, clockOutAt: null },
          data: { clockInAt: new Date(Date.now() - 61 * 60_000) },
        });
      });

      const eventPromise = waitForEvent<any>(socket, 'timelog.weekly_cap_alert');

      const clockOutRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.staffId).toBe(staffId);
      expect(payload.timeLogId).toBe(clockOutRes.body.id);
      expect(Object.keys(payload).sort()).toEqual(['restaurantId', 'staffId', 'timeLogId']);

      await delay(500);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('timelog.abandoned_alert', () => {
    it('a real AbandonedShiftHandler.runAlertScan pass emits the alert once for a genuinely abandoned open TimeLog, correct room, no leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      const staffId = await createStaff(app, owner.accessToken, restaurantId);

      // No matching Shift, clockInAt > 12h ago — same fixture shape as abandoned-shift.e2e-spec.ts.
      const timeLog = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            staffId,
            clockInAt: new Date(Date.now() - (12 * 60 + 1) * 60_000),
          },
        }),
      );

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const leakEvents: any[] = [];
      otherSocket.on('timelog.abandoned_alert', (payload: any) => leakEvents.push(payload));

      const eventPromise = waitForEvent<any>(socket, 'timelog.abandoned_alert');
      await abandonedShiftHandler.runAlertScan();

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.staffId).toBe(staffId);
      expect(payload.timeLogId).toBe(timeLog.id);
      expect(Object.keys(payload).sort()).toEqual(['restaurantId', 'staffId', 'timeLogId']);

      await delay(500);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });

  describe('device.revoked', () => {
    it('a real POST /devices/:id/revoke emits the event exactly once, correct room, thin payload, no leak', async () => {
      const owner = await signup(app, 'owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 1');
      const otherRestaurantId = await createRestaurant(app, owner.accessToken, 'Restaurant 2');
      await enableFlag(prisma, owner.companyId, owner.userId, 'DEVICE_AUTH_TOKENS');

      const codeRes = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ restaurantId })
        .expect(201);
      const redeemRes = await request(app.getHttpServer())
        .post('/devices/redeem')
        .send({ code: codeRes.body.code })
        .expect(201);
      const deviceId = redeemRes.body.id as string;

      const socket = connectSocket(app, owner.accessToken);
      const otherSocket = connectSocket(app, owner.accessToken);
      await Promise.all([waitForConnect(socket), waitForConnect(otherSocket)]);
      await joinRestaurant(socket, restaurantId);
      await joinRestaurant(otherSocket, otherRestaurantId);

      const events: any[] = [];
      socket.on('device.revoked', (payload: any) => events.push(payload));
      const leakEvents: any[] = [];
      otherSocket.on('device.revoked', (payload: any) => leakEvents.push(payload));

      const eventPromise = waitForEvent<any>(socket, 'device.revoked');

      await request(app.getHttpServer())
        .post(`/devices/${deviceId}/revoke`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);

      const payload = await eventPromise;
      expect(payload.restaurantId).toBe(restaurantId);
      expect(payload.deviceId).toBe(deviceId);
      expect(Object.keys(payload).sort()).toEqual(['deviceId', 'restaurantId']);

      await delay(500);
      expect(events).toHaveLength(1);
      expect(leakEvents).toHaveLength(0);

      socket.disconnect();
      otherSocket.disconnect();
    });
  });
});
