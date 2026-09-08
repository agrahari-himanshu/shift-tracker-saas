import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InviteAcceptRequestDto } from '@shift-tracker/types';
import { CompaniesService } from './companies.service';

/** US-2.3 — no auth guard: the raw token in the path is the credential. */
@ApiTags('companies')
@Controller('invites')
export class InviteAcceptController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post(':token/accept')
  @HttpCode(HttpStatus.OK)
  async accept(@Param('token') token: string, @Body() body: InviteAcceptRequestDto) {
    const { membership, isNewUser, accessToken, expiresIn } = await this.companiesService.acceptInvite(token, body.password);
    return { membershipId: membership.id, companyId: membership.companyId, isNewUser, accessToken, expiresIn };
  }
}
