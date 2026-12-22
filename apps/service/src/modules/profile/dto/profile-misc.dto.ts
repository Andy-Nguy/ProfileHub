import { IsString, IsNotEmpty, IsUrl, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ICreateSkillDto,
  ICreateSocialLinkDto,
  SkillCategory,
  SocialPlatform,
} from '@profilehub/types';
import { trimString } from '../../../shared/helpers';

export class SkillDto implements ICreateSkillDto {
  @ApiProperty({ example: 'TypeScript' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ enum: SkillCategory, example: SkillCategory.TECHNICAL })
  @IsEnum(SkillCategory)
  @IsOptional()
  category?: SkillCategory;
}

export class SocialLinkDto implements ICreateSocialLinkDto {
  @ApiProperty({ enum: SocialPlatform, example: SocialPlatform.GITHUB })
  @IsEnum(SocialPlatform)
  platform: SocialPlatform;

  @ApiProperty({ example: 'https://github.com/octocat' })
  @IsUrl()
  @MaxLength(2048)
  url: string;
}
