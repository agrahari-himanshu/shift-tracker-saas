import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean } from 'class-validator';

/**
 * TDD §5: Request DTOs live in `packages/types`, `class-validator`-decorated,
 * behind the global `ValidationPipe` — a client sending `companyId` in a body
 * must be rejected, not silently dropped; tenant is always resolved server-side.
 */
export class CreateRestaurantRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'Main Location' })
  name!: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: '123 Main St' })
  address!: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({
    example: 'America/New_York',
    description: 'IANA timezone identifier',
  })
  timezone!: string;

  @IsOptional()
  @IsBoolean()
  @ApiProperty({ example: false, required: false })
  deviceAuthRequired?: boolean;
}
