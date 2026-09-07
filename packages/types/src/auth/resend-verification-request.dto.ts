import { IsEmail } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResendVerificationRequestDto {
  @ApiProperty()
  @IsEmail()
  email!: string;
}
