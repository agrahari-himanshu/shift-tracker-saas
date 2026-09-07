import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlatformPrismaService } from './platform-prisma.service';
import { PlatformAdminService } from './platform-admin.service';
import { PlatformAdminController } from './platform-admin.controller';

@Module({
  imports: [AuthModule],
  controllers: [PlatformAdminController],
  providers: [PlatformPrismaService, PlatformAdminService],
  exports: [PlatformPrismaService, PlatformAdminService],
})
export class PlatformAdminModule {}
