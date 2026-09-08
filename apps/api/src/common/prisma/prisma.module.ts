import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Internal token for the *real* `PrismaService` instance (the one Nest actually instantiates
 * and runs `OnModuleInit`/`OnModuleDestroy` on). Everything else in the app should keep
 * injecting `PrismaService` by class/type as before — see the `provide: PrismaService` factory
 * below, which is what every existing constructor-injected `private readonly prisma:
 * PrismaService` actually resolves to.
 */
const RAW_PRISMA_SERVICE = Symbol('RAW_PRISMA_SERVICE');

@Global()
@Module({
  providers: [
    { provide: RAW_PRISMA_SERVICE, useClass: PrismaService },
    {
      // Every consumer typed against `PrismaService` receives this RLS-session-aware client
      // instead of the raw one — see `PrismaService.withRlsSessionContext()`. No call site
      // elsewhere in the app needs to change.
      provide: PrismaService,
      useFactory: (raw: PrismaService) => raw.withRlsSessionContext() as unknown as PrismaService,
      inject: [RAW_PRISMA_SERVICE],
    },
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
