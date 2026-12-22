import { ApiProperty } from '@nestjs/swagger';
import { ILoginResponse, IMessageResponse, IRefreshResponse } from '@profilehub/types';
import { AuthMeUserDto } from './auth-me-response.dto';

export class MessageResponseDto implements IMessageResponse {
  @ApiProperty({ example: 'Operation completed successfully.' })
  message: string;
}

export class LoginResponseDto implements ILoginResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ type: () => AuthMeUserDto })
  user: AuthMeUserDto;

  @ApiProperty({ example: false })
  needsOnboarding: boolean;
}

export class RefreshResponseDto implements IRefreshResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;
}
