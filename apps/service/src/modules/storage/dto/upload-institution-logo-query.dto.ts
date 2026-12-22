import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trimString } from '../../../shared/helpers';

export class UploadInstitutionLogoQueryDto {
  @ApiProperty({ description: 'Name of the institution', maxLength: 150 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  institutionName: string;
}
