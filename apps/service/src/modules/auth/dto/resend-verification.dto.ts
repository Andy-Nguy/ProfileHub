import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IResendVerificationDto } from '@profilehub/types';
import { normalizeEmail } from '../../../shared/helpers';

export class ResendVerificationDto implements IResendVerificationDto {
  @ApiProperty({ example: 'john@example.com' })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(320)
  email: string;
}
