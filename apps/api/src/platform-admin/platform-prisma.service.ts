import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient as PrismaClientLib } from '@prisma/client';

/**
 * The ONLY Prisma client in this codebase allowed to run cross-tenant queries
 * (TDD §4.1, FDD §8.1). It intentionally has NO tenant-scoping middleware attached.
 * Only `platform-admin` may inject this — never repurpose it, and never let another
 * module reach for it instead of the default `PrismaService`.
 */
@Injectable()
export class PlatformPrismaService extends PrismaClientLib implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ errorFormat: 'pretty' });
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
