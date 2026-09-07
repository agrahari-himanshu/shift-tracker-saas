import { IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InviteAcceptRequestDto {
  /**
   * Required only when the invited email has no existing User (new-user branch, TDD §6.4).
   * The service determines which branch applies server-side; the field is optional here
   * because the existing-user branch legitimately omits it.
   */
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password?: string;
}
