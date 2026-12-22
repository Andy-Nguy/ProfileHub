import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { trimString } from '../../../shared/helpers';

export class SearchCompaniesDto {
  @ApiProperty({ description: 'Search term for company name or domain', example: 'Google' })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  q: string;
}
