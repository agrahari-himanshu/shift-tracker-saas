import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type Redis from 'ioredis';

/**
 * TDD §10/§12 — "Server publishes via Redis pub/sub (`@socket.io/redis-adapter`) so any Nest
 * instance can emit regardless of which instance holds the connection... this project already
 * uses Redis... wire the existing Redis connection/config, don't invent a new one."
 *
 * Takes the app's single `ioredis` client (the same one `@shift-tracker/cache`'s `CacheModule`
 * already constructs from `REDIS_URL`) and `.duplicate()`s it into the dedicated pub/sub
 * connections `@socket.io/redis-adapter` needs — `duplicate()` reuses the same connection
 * options (host/port/auth), so no separate Redis config is introduced.
 */
export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  constructor(
    app: INestApplicationContext,
    private readonly redisClient: Redis,
  ) {
    super(app);
  }

  async connectToRedis(): Promise<void> {
    const pubClient = this.redisClient.duplicate();
    const subClient = this.redisClient.duplicate();
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  createIOServer(port: number, options?: ServerOptions): unknown {
    const server = super.createIOServer(port, options);
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}
