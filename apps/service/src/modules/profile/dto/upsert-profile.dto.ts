// dto/upsert-profile.dto.ts
import { Transform } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ICreateProfileDto, VisibilityTypeEnum } from '@profilehub/types';
import { trimString } from '../../../shared/helpers';

export class UpsertProfileDto implements ICreateProfileDto {
  @ApiProperty({ example: 'Andy Nguyen' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  displayName: string;

  @ApiPropertyOptional({ example: 'Senior Full Stack Engineer', nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(220)
  headline?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', nullable: true })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  avatarUrl?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/cover.jpg', nullable: true })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  coverUrl?: string | null;

  @ApiPropertyOptional({
    example: 'Software engineer passionate about building high-performance web applications.',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  bio?: string | null;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City, Vietnam', nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string | null;

  @ApiPropertyOptional({ example: 'Information Technology', nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string | null;

  @ApiPropertyOptional({ enum: VisibilityTypeEnum, default: VisibilityTypeEnum.PUBLIC })
  @IsOptional()
  @IsEnum(VisibilityTypeEnum)
  visibility?: VisibilityTypeEnum;
}
