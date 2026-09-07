import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient as PrismaClientLib } from '@prisma/client';
import { tenantScopingMiddleware } from '../tenant/tenant-scoping.middleware';

/**
 * The default injected Prisma client. Every tenant-scoped model query made through this
 * client is fail-closed scoped by `companyId` via `tenantScopingMiddleware` (TDD §4.1).
 *
 * This is NOT the client `platform-admin` uses for cross-tenant queries — see
 * `PlatformPrismaService`, a distinct, explicitly-named client with no tenant middleware.
 * Never repurpose this service for a cross-tenant query.
 */
@Injectable()
export class PrismaService extends PrismaClientLib implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      errorFormat: 'pretty',
    });
    (this as unknown as { $use: (mw: unknown) => void }).$use(tenantScopingMiddleware());
  }

  async onModuleInit() {
    if (this.$connect) {
      await this.$connect();
    }
  }

  async onModuleDestroy() {
    if (this.$disconnect) {
      await this.$disconnect();
    }
  }
}
