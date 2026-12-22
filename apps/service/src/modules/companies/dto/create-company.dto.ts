import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ICreateCompanyDto } from '@profilehub/types';
import { normalizeOptionalDomain, trimString } from '../../../shared/helpers';

export class CreateCompanyDto implements ICreateCompanyDto {
  @ApiProperty()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ nullable: true })
  @Transform(normalizeOptionalDomain)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string | null;
}
