import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString } from 'class-validator';

export class UpdateShiftRequestDto {
  @IsOptional()
  @IsString()
  @ApiProperty({ required: false })
  staffId?: string;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false })
  startTime?: string;

  @IsOptional()
  @IsISO8601()
  @ApiProperty({ required: false })
  endTime?: string;
}
