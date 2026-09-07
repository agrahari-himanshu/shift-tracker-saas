import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Mirrors the Prisma `InviteRole` enum (`OWNER` | `MANAGER`) as declared in TDD §3/§6.4.
 * Validation here only checks the value is a *recognized* role; the Phase-1 narrowing that
 * rejects `MANAGER` (no `Restaurant` model yet) is a deliberate business rule enforced in
 * `CompaniesService`, not a validation-pipe rejection — see the plan's §2.2 US-2.2 note.
 */
export class InviteRequestDto {
  @ApiProperty()
  @IsEmail()
  invitedEmail!: string;

  @ApiProperty({ enum: ['OWNER', 'MANAGER'] })
  @IsIn(['OWNER', 'MANAGER'])
  role!: 'OWNER' | 'MANAGER';

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  restaurantId?: string;
}
