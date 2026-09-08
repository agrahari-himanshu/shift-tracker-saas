import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsISO8601, IsObject, IsOptional, IsString } from 'class-validator';

/**
 * TDD §11 — `POST /restaurants/:id/schedules/ai-generate`. `restaurantId`/`companyId` are
 * resolved server-side (route param + tenant context), never taken from this body.
 * `targetHoursPerStaff` is an optional soft constraint passed through to Gemini alongside
 * `Staff.weeklyHourCap` (TDD §8.5) — advisory only, never a second hard-block mechanism.
 */
export class GenerateAiScheduleRequestDto {
  @IsISO8601()
  @ApiProperty({ example: '2026-09-14', description: 'ISO date, restaurant-local week start (Monday).' })
  weekStartDate!: string;

  @IsArray()
  @IsString({ each: true })
  @ApiProperty({ type: [String], description: 'Staff ids eligible for this draft batch.' })
  staffIds!: string[];

  @IsOptional()
  @IsObject()
  @ApiProperty({ required: false, type: 'object', additionalProperties: { type: 'number' } })
  targetHoursPerStaff?: Record<string, number>;
}
