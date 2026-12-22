import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';

import { OtpPurposeEnum } from '@profilehub/types';
import { User } from '../../entities/user.entity';
import { ProfileEntity } from '../../entities/profile.entity';
import { AppEventEnum } from '../../events/app-events.types';
import { EventsService } from '../../events/events.service';
import { UserService } from '../user/user.service';
import { UsersRepository } from '../user/repositories/users.repository';
import { OTP_EXPIRY_MINUTES, OtpService, OtpVerificationOutcome } from '../otp/otp.service';
import { RefreshTokenService } from '../refresh-token/refresh-token.service';

import { hashPassword, verifyPassword } from '../../shared/helpers';
import { ProfileService } from '../profile/profile.service';

import {
  AuthMeResponseDto,
  LoginDto,
  LoginResponseDto,
  MessageResponseDto,
  RegisterDto,
  VerifyEmailDto,
} from './dto';

const NEUTRAL_RESEND_MESSAGE =
  'If an unverified account exists for that email, a new verification code has been sent.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly otpService: OtpService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly eventsService: EventsService,
    private readonly dataSource: DataSource,
    private readonly profileService: ProfileService,
    private readonly usersRepository: UsersRepository,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private isUniqueConstraintViolation(error: unknown): boolean {
    if (error instanceof QueryFailedError) {
      const code = (error.driverError as { code?: string } | undefined)?.code;
      return code === '23505';
    }
    return false;
  }

  // ── REGISTER ────────────────────────────────────────────────────────

  /**
   * Register a new user.
   *
   * Flow:
   * 1. Normalize email and validate uniqueness of email + username
   * 2. Hash password with bcrypt (never store raw)
   * 3. Inside one transaction: create inactive user + generate/save hashed OTP
   * 4. After commit: emit async verification OTP email event (never blocks HTTP)
   * 5. Return success message only (no tokens, no user data)
   */
  async register(dto: RegisterDto): Promise<MessageResponseDto> {
    const email = this.normalizeEmail(dto.email);
    this.logger.debug('Register process initiated');

    // 1. Check uniqueness (fast-path single DB query)
    await this.userService.assertUnique(email, dto.username);

    // 2. Hash password
    const passwordHash = await hashPassword(dto.password);

    // 3. Create inactive user + OTP atomically in a single transaction
    let created: { user: User; otp: string };
    try {
      created = await this.dataSource.transaction(async (manager) => {
        const user = await this.userService.createInactiveUser(
          {
            email,
            username: dto.username,
            passwordHash,
          },
          manager,
        );
        const otp = await this.otpService.createOtp(email, OtpPurposeEnum.REGISTER, manager);
        return { user, otp };
      });
    } catch (error) {
      if (this.isUniqueConstraintViolation(error)) {
        throw new ConflictException('Email or username is already registered');
      }
      throw error;
    }

    this.logger.debug('Inactive user and OTP created in transaction', { userId: created.user.id });

    // 4. Emit verification email event AFTER transaction commits
    this.eventsService.emit(AppEventEnum.USER_VERIFICATION_OTP_REQUESTED, {
      email,
      otp: created.otp,
      expiryMinutes: OTP_EXPIRY_MINUTES,
    });

    return {
      message: 'Registration successful. Please check your email for the verification code.',
    };
  }

  private throwForOtpOutcome(
    outcome: Exclude<OtpVerificationOutcome, { status: 'verified' }>,
  ): never {
    switch (outcome.status) {
      case 'not_found':
        throw new BadRequestException('No active OTP found. Please request a new one.');
      case 'expired':
        throw new BadRequestException('OTP has expired. Please request a new one.');
      case 'max_attempts':
        throw new BadRequestException('Maximum OTP attempts exceeded. Please request a new one.');
      case 'invalid':
        throw new BadRequestException(
          `Invalid OTP. ${outcome.remainingAttempts} attempt(s) remaining.`,
        );
    }
  }

  // ── VERIFY EMAIL ────────────────────────────────────────────────────

  /**
   * Verify user email with OTP.
   *
   * Uses a single database transaction to ensure atomicity:
   * - Verify/consume OTP (with pessimistic_write lock)
   * - On failed OTP check (invalid/expired/max_attempts/not_found), return outcome
   *   so attempt_count / is_used updates commit before throwing BadRequestException
   * - On verified OTP, activate user + create profile in the same transaction;
   *   if either fails, the entire transaction rolls back and the OTP is not consumed.
   */
  async verifyEmail(dto: VerifyEmailDto): Promise<MessageResponseDto> {
    const email = this.normalizeEmail(dto.email);
    this.logger.debug('Verify email request initiated');

    let verifiedUserId: string | undefined;

    const { otpOutcome } = await this.dataSource.transaction(async (manager) => {
      const outcome = await this.otpService.verifyAndConsumeOtp(
        email,
        dto.code,
        OtpPurposeEnum.REGISTER,
        manager,
      );

      if (outcome.status !== 'verified') {
        return { otpOutcome: outcome };
      }

      const user = await manager.findOne(User, {
        where: { email },
      });

      if (!user) {
        throw new BadRequestException('User not found');
      }

      if (user.isActive) {
        throw new BadRequestException('Email is already verified');
      }

      user.isActive = true;
      user.emailVerifiedAt = new Date();
      const activatedUser = await manager.save(user);
      verifiedUserId = activatedUser.id;
      this.logger.debug('User activated in transaction', { userId: activatedUser.id });

      // Automatically create profile with display_name = username
      const profile = manager.create(ProfileEntity, {
        userId: user.id,
        displayName: user.username,
      });
      const createdProfile = await manager.save(profile);
      this.logger.debug('Profile created in transaction', { profileId: createdProfile.id });

      return { otpOutcome: outcome };
    });

    if (otpOutcome.status !== 'verified') {
      this.throwForOtpOutcome(otpOutcome);
    }

    this.logger.debug('Email verification transaction completed', { userId: verifiedUserId });

    return {
      message: 'Email verified successfully. You can now log in.',
    };
  }

  // ── RESEND VERIFICATION ─────────────────────────────────────────────

  /**
   * Resend email verification OTP.
   * Always returns a neutral success message to prevent account enumeration.
   */
  async resendVerification(rawEmail: string): Promise<MessageResponseDto> {
    const email = this.normalizeEmail(rawEmail);
    const user = await this.userService.findByEmailWithPassword(email);

    if (!user || user.isActive) {
      return { message: NEUTRAL_RESEND_MESSAGE };
    }

    const otp = await this.otpService.createOtp(email, OtpPurposeEnum.REGISTER);
    this.eventsService.emit(AppEventEnum.USER_VERIFICATION_OTP_REQUESTED, {
      email,
      otp,
      expiryMinutes: OTP_EXPIRY_MINUTES,
    });

    this.logger.debug('Verification OTP resent', { userId: user.id });
    return { message: NEUTRAL_RESEND_MESSAGE };
  }

  // ── LOGIN ───────────────────────────────────────────────────────────

  /**
   * Authenticate user with email + password.
   *
   * Security decisions:
   * - Rejects inactive (unverified) users
   * - Uses constant-time password comparison (bcrypt.compare)
   * - Generates separate access + refresh tokens
   * - Stores ONLY hashed refresh token in DB
   * - Records user_agent and ip_address for audit trail
   */
  async login(
    dto: LoginDto,
    meta: { userAgent?: string; ipAddress?: string },
  ): Promise<LoginResponseDto & { refreshToken: string }> {
    const email = this.normalizeEmail(dto.email);
    this.logger.debug('Login attempt initiated');

    const user = await this.userService.findByEmailWithPassword(email);

    // Generic error message to prevent user enumeration
    if (!user) {
      this.logger.debug('Login failed: user not found');
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      this.logger.debug('Login failed: account not activated', { userId: user.id });
      throw new UnauthorizedException('Account is not activated. Please verify your email first.');
    }

    // Constant-time password comparison via bcrypt
    const isPasswordValid = await verifyPassword(dto.password, user.passwordHash);

    if (!isPasswordValid) {
      this.logger.debug('Login failed: invalid password', { userId: user.id });
      throw new UnauthorizedException('Invalid email or password');
    }

    // Generate token pair
    const tokenPair = await this.refreshTokenService.generateTokenPair(user.id, user.role);
    this.logger.debug('Token pair generated', { userId: user.id });

    // Execute independent post-auth calls in parallel
    const [, , onboardingStatus] = await Promise.all([
      this.refreshTokenService.saveRefreshToken({
        userId: user.id,
        jti: tokenPair.jti,
        rawToken: tokenPair.refreshToken,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      }),
      this.userService.updateLastLogin(user.id),
      this.profileService.getOnboardingStatus(user.id),
    ]);

    this.logger.debug('Post-auth session state prepared', {
      userId: user.id,
      jti: tokenPair.jti,
      needsOnboarding: onboardingStatus.needsOnboarding,
      completion: onboardingStatus.profileCompletion,
    });

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: tokenPair.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        profile: onboardingStatus.profile,
      },
      needsOnboarding: onboardingStatus.needsOnboarding,
    };
  }

  // ── REFRESH TOKEN ───────────────────────────────────────────────────

  /**
   * Refresh the access token using the refresh token from the cookie.
   *
   * Implements OWASP-recommended refresh token rotation:
   * 1. Validate the existing refresh token
   * 2. Revoke it
   * 3. Issue a brand new token pair
   * 4. Save the new hashed refresh token
   */
  async refreshTokens(
    rawRefreshToken: string,
    meta: { userAgent?: string; ipAddress?: string },
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    skipCookie?: boolean;
  }> {
    this.logger.debug('Refresh tokens request received');

    // Atomically validates the old token and issues a new pair in one transaction.
    // This eliminates the race condition window that existed when validate and
    // rotate were two separate operations.
    const tokenPair = await this.refreshTokenService.validateAndRotate({
      rawToken: rawRefreshToken,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });

    this.logger.debug('Tokens refreshed successfully, new pair rotated');

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: tokenPair.refreshToken,
      skipCookie: tokenPair.skipCookie,
    };
  }

  // ── LOGOUT ──────────────────────────────────────────────────────────

  /**
   * Logout by revoking the refresh token.
   * The access token remains valid until it naturally expires (15m max).
   */
  async logout(rawRefreshToken: string): Promise<MessageResponseDto> {
    this.logger.debug('Logout process initiated');
    if (!rawRefreshToken) {
      return { message: 'Logged out successfully' };
    }

    try {
      const { jti } = await this.refreshTokenService.findValidTokenRecord(rawRefreshToken);
      await this.refreshTokenService.revokeByJti(jti);
      this.logger.debug('Refresh token successfully revoked for logout', { jti });
    } catch (error) {
      // Silently handle invalid tokens during logout
      // The user is logging out regardless — don't error
      const message = error instanceof Error ? error.message : String(error);
      this.logger.debug(`Logout called with invalid/expired refresh token: ${message}`);
    }

    return { message: 'Logged out successfully' };
  }

  // ── GET ME ──────────────────────────────────────────────────────────

  /**
   * Get authenticated user's session bootstrap data.
   */
  async getUserProfile(userId: string): Promise<AuthMeResponseDto> {
    this.logger.debug('Fetching user profile details', { userId });
    const user = await this.usersRepository.findActiveUserById(userId);

    if (!user) {
      this.logger.debug('User not found or inactive', { userId });
      throw new UnauthorizedException('User not found');
    }

    if (user.deletedAt !== null) {
      this.logger.debug('User account has been deleted', { userId });
      throw new UnauthorizedException('Account has been deleted');
    }

    if (!user.isActive) {
      this.logger.debug('User account is not active', { userId });
      throw new UnauthorizedException('Account is not active');
    }

    const onboardingStatus = await this.profileService.getOnboardingStatus(userId);
    this.logger.debug('User profile session bootstrap loaded successfully', {
      userId,
      needsOnboarding: onboardingStatus.needsOnboarding,
    });

    return {
      authenticated: true,
      needsOnboarding: onboardingStatus.needsOnboarding,
      profileCompletion: onboardingStatus.profileCompletion,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        profile: onboardingStatus.profile,
      },
    };
  }
}
