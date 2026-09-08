import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Backend UserResponseDto class with @Transform decorators for Date serialization.
 * Used internally by auth endpoints to serialize Date fields to ISO strings.
 * The ClassSerializerInterceptor will use @Expose/@Exclude and @Transform to serialize.
 *
 * TDD §13 — DTOs are class-based on the backend with transformations;
 * packages/types has only interface shapes for the frontend.
 */
@Exclude()
export class UserResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  email!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  // toPlainOnly: this must fire exactly once, when the global ClassSerializerInterceptor
  // converts the response instance to plain JSON (instanceToPlain) for the wire. Without the
  // direction flag, @Transform also fires on plainToInstance/plainToClass — which happens
  // whenever this DTO is constructed (e.g. a controller building a nested DTO before handing
  // it to the interceptor) — converting the Date to a string too early. A later instanceToPlain
  // pass would then call .toISOString() on that already-converted string and throw.
  @Transform(({ value }) => (value ? value.toISOString() : null), { toPlainOnly: true })
  emailVerifiedAt!: string | null;

  @Expose()
  @ApiProperty()
  isPlatformAdmin!: boolean;

  @Expose()
  @ApiProperty()
  @Transform(({ value }) => value.toISOString(), { toPlainOnly: true })
  createdAt!: string;

  // passwordHash intentionally has no @Expose() — default-deny (TDD §13.2)
}
