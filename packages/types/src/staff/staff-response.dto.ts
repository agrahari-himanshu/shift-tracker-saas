import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

@Exclude()
export class StaffResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  name!: string;

  // `@Type(() => Number)` is required here, not just cosmetic: `weeklyHourCap` arrives from
  // Prisma as a `Decimal` (decimal.js) instance. Without an explicit target type,
  // class-transformer's `plainToInstance` (PLAIN_TO_CLASS, the direction the controller uses
  // — see `StaffController.createStaff`/`updateStaff`) has no `@Type`/reflected-metadata to go
  // on for this property (the TS-emitted `design:type` for a `number | null` union is the bare
  // `Object` constructor, which isn't useful), so it falls back to guessing a target type from
  // the *runtime value's own constructor* — i.e. `Decimal` — and calls `new Decimal()` with no
  // argument, which decimal.js rejects ("Invalid argument: undefined"), 500ing the request
  // whenever `weeklyHourCap` is set. `@Type(() => Number)` pins the target type so
  // class-transformer takes the `targetType === Number` branch (`Number(value)`) instead, which
  // correctly coerces a `Decimal` via its `valueOf()`. The `@Transform` below still does the
  // real work for the CLASS_TO_PLAIN direction (actual HTTP serialization via
  // `ClassSerializerInterceptor`).
  @Expose()
  @Type(() => Number)
  @Transform(({ value }) => (value == null ? null : Number(value)), { toPlainOnly: true })
  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'Weekly hour cap in hours, e.g. 40.00',
  })
  weeklyHourCap?: number | null;

  @Expose()
  @ApiProperty({ nullable: true, type: 'object' })
  employmentDetails?: Record<string, unknown> | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
