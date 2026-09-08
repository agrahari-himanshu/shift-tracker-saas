import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, Min } from 'class-validator';

export class UpdateStaffRequestDto {
  @IsOptional()
  @IsString()
  @ApiProperty({ example: 'Jane Doe', required: false })
  name?: string;

  @IsOptional()
  @IsString()
  @ApiProperty({
    example: '5678',
    description: 'New PIN (4-6 digits)',
    required: false,
  })
  pin?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @ApiProperty({
    example: 45,
    description: 'Updated weekly hour cap',
    required: false,
  })
  weeklyHourCap?: number;

  @IsOptional()
  @ApiProperty({
    example: { title: 'Senior Manager', hourlyRate: 18.5 },
    description: 'Updated employment details',
    required: false,
    type: 'object',
  })
  employmentDetails?: Record<string, unknown>;
}
