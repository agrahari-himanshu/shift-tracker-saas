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
  @Transform(({ value }) => (value ? value.toISOString() : null))
  emailVerifiedAt!: string | null;

  @Expose()
  @ApiProperty()
  isPlatformAdmin!: boolean;

  @Expose()
  @ApiProperty()
  @Transform(({ value }) => value.toISOString())
  createdAt!: string;

  // passwordHash intentionally has no @Expose() — default-deny (TDD §13.2)
}
