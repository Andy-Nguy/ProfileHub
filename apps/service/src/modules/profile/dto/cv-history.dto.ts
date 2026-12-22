import { Transform } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsBoolean,
  ValidateIf,
  IsEnum,
  IsUUID,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, ICreateEducationDto, ICreateExperienceDto } from '@profilehub/types';
import { trimString } from '../../../shared/helpers';

export class ExperienceDto implements ICreateExperienceDto {
  @ApiProperty({ example: 'Senior Software Engineer' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiProperty({ example: 'Tech Corp' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  company: string;

  @ApiPropertyOptional({ example: 'd3b07384-d113-494b-9c8e-aa67439366e4', nullable: true })
  @IsOptional()
  @IsUUID()
  companyId?: string | null;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City, Vietnam', nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string | null;

  @ApiPropertyOptional({ enum: EmploymentType, example: EmploymentType.FULL_TIME })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiProperty({ example: '2022-01-01' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ example: '2024-01-01', nullable: true })
  @IsOptional()
  @ValidateIf((o) => !o.isCurrent && o.endDate != null)
  @IsDateString()
  endDate?: string | null;

  @ApiProperty({ example: false })
  @IsBoolean()
  isCurrent: boolean;

  @ApiPropertyOptional({
    example: 'Developed scalable microservices and led a team of 5 engineers.',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class EducationDto implements ICreateEducationDto {
  @ApiProperty({ example: 'Ho Chi Minh City University of Technology' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  institution: string;

  @ApiPropertyOptional({ example: "Bachelor's Degree", nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  degree?: string | null;

  @ApiPropertyOptional({ example: 'Computer Science', nullable: true })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fieldOfStudy?: string | null;

  @ApiProperty({ example: '2018-09-01' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ example: '2022-06-30', nullable: true })
  @IsOptional()
  @ValidateIf((o) => !o.isCurrent && o.endDate != null)
  @IsDateString()
  endDate?: string | null;

  @ApiProperty({ example: false })
  @IsBoolean()
  isCurrent: boolean;

  @ApiPropertyOptional({ example: 'https://example.com/logo.png', nullable: true })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  institutionLogoUrl?: string | null;

  @ApiPropertyOptional({ example: 'Graduated with Distinction.', nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;
}
