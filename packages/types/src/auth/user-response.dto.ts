import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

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
  emailVerifiedAt!: Date | null;

  @Expose()
  @ApiProperty()
  isPlatformAdmin!: boolean;

  @Expose()
  @ApiProperty()
  createdAt!: Date;
  // passwordHash intentionally has no @Expose() — default-deny
}
