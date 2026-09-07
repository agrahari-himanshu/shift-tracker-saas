import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SetFeatureFlagRequestDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}
