import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';

import { ApiRoutePrefixesEnum, AuthApiRoutesEnum } from '@profilehub/types';
import { AuthService } from './auth.service';
import {
  RegisterDto,
  VerifyEmailDto,
  ResendVerificationDto,
  LoginDto,
  AuthMeResponseDto,
  MessageResponseDto,
  LoginResponseDto,
  RefreshResponseDto,
} from './dto';
import { CurrentUser, Public } from './decorators';
import {
  getRefreshCookieOptions,
  getRefreshCookieName,
  getClearRefreshCookieOptions,
} from '../../shared/helpers';

@ApiTags('Auth')
@Controller(ApiRoutePrefixesEnum.AUTH)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  // ── REGISTER ────────────────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.REGISTER)
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user account' })
  @ApiResponse({ status: 201, description: 'Registration successful', type: MessageResponseDto })
  @ApiResponse({ status: 409, description: 'Email or username already taken' })
  async register(@Body() dto: RegisterDto): Promise<MessageResponseDto> {
    return this.authService.register(dto);
  }

  // ── VERIFY EMAIL ────────────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.VERIFY_EMAIL)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email with OTP code' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid or expired OTP' })
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<MessageResponseDto> {
    return this.authService.verifyEmail(dto);
  }

  // ── RESEND VERIFICATION ─────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.RESEND_VERIFICATION)
  @Throttle({ default: { limit: 3, ttl: 60000 } }) // 3 requests per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification OTP code' })
  @ApiResponse({
    status: 200,
    description: 'Neutral confirmation returned whether or not account exists',
    type: MessageResponseDto,
  })
  async resendVerification(@Body() dto: ResendVerificationDto): Promise<MessageResponseDto> {
    return this.authService.resendVerification(dto.email);
  }

  // ── LOGIN ───────────────────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.LOGIN)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful', type: LoginResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    const result = await this.authService.login(dto, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip ?? req.socket.remoteAddress,
    });

    // Set refresh token in httpOnly cookie
    const nodeEnv = this.config.get<string>('NODE_ENV', 'development');
    res.cookie(getRefreshCookieName(), result.refreshToken, getRefreshCookieOptions(nodeEnv));

    // Return access token in JSON body — NOT the refresh token
    return {
      accessToken: result.accessToken,
      user: result.user,
      needsOnboarding: result.needsOnboarding,
    };
  }

  // ── REFRESH ─────────────────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.REFRESH)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token cookie' })
  @ApiResponse({
    status: 200,
    description: 'Tokens refreshed successfully',
    type: RefreshResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RefreshResponseDto> {
    const rawRefreshToken = req.cookies?.[getRefreshCookieName()];

    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token not found');
    }

    const result = await this.authService.refreshTokens(rawRefreshToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip ?? req.socket.remoteAddress,
    });

    if (!result.skipCookie && result.refreshToken) {
      const nodeEnv = this.config.get<string>('NODE_ENV', 'development');
      res.cookie(getRefreshCookieName(), result.refreshToken, getRefreshCookieOptions(nodeEnv));
    }

    return {
      accessToken: result.accessToken,
    };
  }

  // ── LOGOUT ──────────────────────────────────────────────────────────

  @Public()
  @Post(AuthApiRoutesEnum.LOGOUT)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and revoke refresh token' })
  @ApiResponse({ status: 200, description: 'Logged out successfully', type: MessageResponseDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageResponseDto> {
    const rawRefreshToken = req.cookies?.[getRefreshCookieName()];

    const result = await this.authService.logout(rawRefreshToken);

    // Clear the refresh token cookie
    const nodeEnv = this.config.get<string>('NODE_ENV', 'development');
    res.clearCookie(getRefreshCookieName(), getClearRefreshCookieOptions(nodeEnv));

    return result;
  }

  // ── GET ME ──────────────────────────────────────────────────────────

  @Get(AuthApiRoutesEnum.ME)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user session data',
    description: 'Retrieve authenticated user session bootstrap data including profile',
  })
  @ApiResponse({
    status: 200,
    description: 'User data retrieved successfully',
    type: AuthMeResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing access token, or user is inactive/deleted',
  })
  async getMe(@CurrentUser('id') userId: string): Promise<AuthMeResponseDto> {
    return this.authService.getUserProfile(userId);
  }
}
