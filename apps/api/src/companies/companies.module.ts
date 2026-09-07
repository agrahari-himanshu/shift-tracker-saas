import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CompaniesController } from './companies.controller';
import { InviteAcceptController } from './invite-accept.controller';
import { CompaniesService } from './companies.service';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [CompaniesController, InviteAcceptController],
  providers: [CompaniesService],
  exports: [CompaniesService],
})
export class CompaniesModule {}
