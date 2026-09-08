import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber, Min, Max } from 'class-validator';

/**
 * TDD §5: PIN is submitted in the request body and hashed server-side.
 * The PIN is a 4-6 digit code that staff members use to clock in/out.
 */
export class CreateStaffRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'John Doe' })
  name!: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({
    example: '1234',
    description: 'PIN for staff member (4-6 digits)',
  })
  pin!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @ApiProperty({
    example: 40,
    description: 'Weekly hour cap, e.g. 40.00',
    required: false,
  })
  weeklyHourCap?: number;

  @IsOptional()
  @ApiProperty({
    example: { title: 'Manager', hourlyRate: 15.5 },
    description: 'Free-form employment details (not used in payroll math)',
    required: false,
    type: 'object',
  })
  employmentDetails?: Record<string, unknown>;
}
