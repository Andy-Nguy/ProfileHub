import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { trimString } from '../../../shared/helpers';

export class SearchEducationDto {
  @ApiProperty({ description: 'Search term for institution name', example: 'Harvard' })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  q: string;
}
