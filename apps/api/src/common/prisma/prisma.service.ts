import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient as PrismaClientLib } from '@prisma/client';
import { tenantScopingMiddleware } from '../tenant/tenant-scoping.middleware';
import { rlsSessionContextExtension } from './rls-session-context.extension';

/**
 * The default injected Prisma client. Every tenant-scoped model query made through this
 * client is fail-closed scoped by `companyId` via `tenantScopingMiddleware` (TDD §4.1), and
 * (via `withRlsSessionContext()`, applied once in `PrismaModule`'s provider factory) has the
 * same `companyId` propagated into Postgres's session variable so the defense-in-depth RLS
 * policies in `prisma/migrations/*_add_rls_policies` actually see it (TDD §4.2).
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

  /**
   * Returns an RLS-session-aware wrapper around this same client (same connection pool,
   * same `$use` middleware chain — `$extends` layers on top rather than replacing anything).
   * `PrismaModule` injects the *result* of this under the `PrismaService` token, so every
   * consumer typed against `PrismaService` transparently gets the RLS-aware client without
   * changing a single call site.
   */
  withRlsSessionContext() {
    return this.$extends(rlsSessionContextExtension);
  }
}
