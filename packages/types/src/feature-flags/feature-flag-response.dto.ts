import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

@Exclude()
export class EffectiveFeatureFlagResponseDto {
  @Expose()
  @ApiProperty()
  key!: string;

  @Expose()
  @ApiProperty()
  description!: string;

  @Expose()
  @ApiProperty()
  defaultEnabled!: boolean;

  @Expose()
  @ApiProperty({ nullable: true })
  override!: boolean | null;

  @Expose()
  @ApiProperty()
  enabled!: boolean;
}
