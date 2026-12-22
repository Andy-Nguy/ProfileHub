import { PartialType, ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IUpdateOnboardingDto, IUpdateProfileDto } from '@profilehub/types';
import { trimString } from '../../../shared/helpers';
import { UpsertProfileDto } from './upsert-profile.dto';

// Tất cả field đều optional, kể cả displayName
export class UpdateProfileDto extends PartialType(UpsertProfileDto) implements IUpdateProfileDto {}

export class UpdateOnboardingDto extends UpsertProfileDto implements IUpdateOnboardingDto {
  @ApiProperty({ example: 'Andy Nguyen' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  displayName: string;

  @ApiProperty({ example: 'Full Stack Engineer' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(220)
  headline: string;
}
