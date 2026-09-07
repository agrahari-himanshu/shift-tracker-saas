import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';

// Placeholder for PrismaClient - will be properly typed in Phase 1
// when @prisma/client build scripts are fully executed
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let PrismaClient: any;

try {
  // Attempt to import the generated client at runtime
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  PrismaClient = require('@prisma/client').PrismaClient;
} catch {
  // If not available (e.g., in scaffold phase), use a stub
  PrismaClient = class {
    // Stub implementation
  };
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      errorFormat: 'pretty',
    });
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
