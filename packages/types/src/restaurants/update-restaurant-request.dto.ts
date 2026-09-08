import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class UpdateRestaurantRequestDto {
  @IsOptional()
  @IsString()
  @ApiProperty({ example: 'Updated Location', required: false })
  name?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({ example: '456 New St', required: false })
  address?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({
    example: 'America/Chicago',
    description: 'IANA timezone identifier',
    required: false,
  })
  timezone?: string;

  @IsOptional()
  @IsBoolean()
  @ApiProperty({ example: true, required: false })
  deviceAuthRequired?: boolean;
}
