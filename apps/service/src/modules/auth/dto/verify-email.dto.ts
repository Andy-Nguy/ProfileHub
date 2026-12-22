import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IVerifyEmailDto } from '@profilehub/types';
import { normalizeEmail, trimString } from '../../../shared/helpers';

export class VerifyEmailDto implements IVerifyEmailDto {
  @ApiProperty({ example: 'john@example.com' })
  @Transform(normalizeEmail)
  @IsEmail()
  email: string;

  @ApiProperty({ example: '123456' })
  @Transform(trimString)
  @IsString()
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  code: string;
}
