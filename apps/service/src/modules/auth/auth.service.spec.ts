import {
  BadRequestException,
  ConflictException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { OtpPurposeEnum, UserRole, VisibilityTypeEnum } from '@profilehub/types';
import { User } from '../../entities/user.entity';
import { ProfileEntity } from '../../entities/profile.entity';
import * as passwordHelper from '../../shared/helpers/password.helper';
import { AppEventEnum } from '../../events/app-events.types';
import { EventsService } from '../../events/events.service';
import { OTP_EXPIRY_MINUTES, OtpService } from '../otp/otp.service';
import { ProfileService } from '../profile/profile.service';
import { RefreshTokenService } from '../refresh-token/refresh-token.service';
import { UsersRepository } from '../user/repositories/users.repository';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    assertUnique: jest.Mock;
    createInactiveUser: jest.Mock;
    findByEmailWithPassword: jest.Mock;
    updateLastLogin: jest.Mock;
  };
  let otpService: {
    createOtp: jest.Mock;
    verifyAndConsumeOtp: jest.Mock;
  };
  let refreshTokenService: {
    generateTokenPair: jest.Mock;
    saveRefreshToken: jest.Mock;
    validateAndRotate: jest.Mock;
    findValidTokenRecord: jest.Mock;
    revokeByJti: jest.Mock;
  };
  let eventsService: {
    emit: jest.Mock;
  };
  let profileService: {
    getOnboardingStatus: jest.Mock;
  };
  let usersRepository: {
    findActiveUserById: jest.Mock;
  };
  let txManager: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
  };
  let dataSource: {
    transaction: jest.Mock;
  };

  const makeUser = (overrides: Partial<User> = {}): User => ({
    id: 'user-id-1',
    email: 'john@example.com',
    username: 'john_doe',
    passwordHash: 'hashed-password',
    role: UserRole.USER,
    isActive: false,
    emailVerifiedAt: null,
    lastLoginAt: null,
    passwordChangedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  });

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);

    jest.spyOn(passwordHelper, 'hashPassword').mockResolvedValue('hashed-password');
    jest.spyOn(passwordHelper, 'verifyPassword').mockResolvedValue(true);

    userService = {
      assertUnique: jest.fn().mockResolvedValue(undefined),
      createInactiveUser: jest.fn().mockResolvedValue(makeUser()),
      findByEmailWithPassword: jest.fn(),
      updateLastLogin: jest.fn().mockResolvedValue(undefined),
    };

    otpService = {
      createOtp: jest.fn().mockResolvedValue('654321'),
      verifyAndConsumeOtp: jest.fn().mockResolvedValue({ status: 'verified' }),
    };

    refreshTokenService = {
      generateTokenPair: jest.fn().mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        jti: 'jti-1',
      }),
      saveRefreshToken: jest.fn().mockResolvedValue(undefined),
      validateAndRotate: jest.fn(),
      findValidTokenRecord: jest.fn(),
      revokeByJti: jest.fn().mockResolvedValue(undefined),
    };

    eventsService = {
      emit: jest.fn(),
    };

    profileService = {
      getOnboardingStatus: jest.fn().mockResolvedValue({
        needsOnboarding: true,
        profileCompletion: 25,
        profile: {
          id: 'profile-id-1',
          displayName: 'john_doe',
          headline: null,
          avatarUrl: null,
          visibility: VisibilityTypeEnum.PUBLIC,
        },
      }),
    };

    usersRepository = {
      findActiveUserById: jest.fn(),
    };

    txManager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation(async (entity: unknown) => entity),
      create: jest.fn((_entity: unknown, data: Record<string, unknown>) => ({ ...data })),
    };

    dataSource = {
      transaction: jest.fn(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb(txManager as unknown as EntityManager),
      ),
    };

    service = new AuthService(
      userService as unknown as UserService,
      otpService as unknown as OtpService,
      refreshTokenService as unknown as RefreshTokenService,
      eventsService as unknown as EventsService,
      dataSource as unknown as DataSource,
      profileService as unknown as ProfileService,
      usersRepository as unknown as UsersRepository,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('register', () => {
    it('normalizes email, creates user and OTP in one transaction, and emits event AFTER commit', async () => {
      const callOrder: string[] = [];

      dataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => {
          callOrder.push('tx-start');
          const result = await cb(txManager as unknown as EntityManager);
          callOrder.push('tx-commit');
          return result;
        },
      );
      eventsService.emit.mockImplementation(() => {
        callOrder.push('event-emit');
      });

      const result = await service.register({
        email: '  John@Example.COM  ',
        username: 'john_doe',
        password: 'StrongPassword1!',
      });

      expect(userService.assertUnique).toHaveBeenCalledWith('john@example.com', 'john_doe');
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(userService.createInactiveUser).toHaveBeenCalledWith(
        {
          email: 'john@example.com',
          username: 'john_doe',
          passwordHash: 'hashed-password',
        },
        txManager,
      );
      expect(otpService.createOtp).toHaveBeenCalledWith(
        'john@example.com',
        OtpPurposeEnum.REGISTER,
        txManager,
      );
      expect(eventsService.emit).toHaveBeenCalledWith(AppEventEnum.USER_VERIFICATION_OTP_REQUESTED, {
        email: 'john@example.com',
        otp: '654321',
        expiryMinutes: OTP_EXPIRY_MINUTES,
      });
      expect(callOrder).toEqual(['tx-start', 'tx-commit', 'event-emit']);
      expect(result).toEqual({
        message: 'Registration successful. Please check your email for the verification code.',
      });
    });

    it('maps PostgreSQL 23505 unique violation to ConflictException and does not emit event', async () => {
      const pgError = new QueryFailedError(
        'INSERT INTO users ...',
        [],
        Object.assign(new Error('duplicate key value violates unique constraint'), {
          code: '23505',
        }),
      );
      userService.createInactiveUser.mockRejectedValue(pgError);

      await expect(
        service.register({
          email: 'john@example.com',
          username: 'john_doe',
          password: 'StrongPassword1!',
        }),
      ).rejects.toThrow(ConflictException);

      expect(eventsService.emit).not.toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    it('verifies OTP, activates user, and creates profile inside the same transaction', async () => {
      const callOrder: string[] = [];
      const user = makeUser({ isActive: false });
      txManager.findOne.mockResolvedValue(user);

      otpService.verifyAndConsumeOtp.mockImplementation(async () => {
        callOrder.push('verify-otp');
        return { status: 'verified' };
      });
      txManager.save.mockImplementation(async (entity: unknown) => {
        if (entity === user) {
          callOrder.push('save-user');
        } else {
          callOrder.push('save-profile');
        }
        return entity;
      });

      const result = await service.verifyEmail({
        email: '  JOHN@Example.com ',
        code: '654321',
      });

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(otpService.verifyAndConsumeOtp).toHaveBeenCalledWith(
        'john@example.com',
        '654321',
        OtpPurposeEnum.REGISTER,
        txManager,
      );
      expect(txManager.findOne).toHaveBeenCalledWith(User, {
        where: { email: 'john@example.com' },
      });
      expect(txManager.create).toHaveBeenCalledWith(ProfileEntity, {
        userId: user.id,
        displayName: user.username,
      });
      expect(callOrder).toEqual(['verify-otp', 'save-user', 'save-profile']);
      expect(user.isActive).toBe(true);
      expect(user.emailVerifiedAt).toBeInstanceOf(Date);
      expect(result).toEqual({
        message: 'Email verified successfully. You can now log in.',
      });
    });

    it('rejects inside transaction when profile save fails so transaction rolls back', async () => {
      const user = makeUser({ isActive: false });
      txManager.findOne.mockResolvedValue(user);
      txManager.save
        .mockResolvedValueOnce(user)
        .mockRejectedValueOnce(new Error('profile save failed'));

      await expect(
        service.verifyEmail({
          email: 'john@example.com',
          code: '654321',
        }),
      ).rejects.toThrow('profile save failed');

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(otpService.verifyAndConsumeOtp).toHaveBeenCalledWith(
        'john@example.com',
        '654321',
        OtpPurposeEnum.REGISTER,
        txManager,
      );
    });

    it.each([
      {
        outcome: { status: 'not_found' as const },
        expectedMessage: 'No active OTP found. Please request a new one.',
      },
      {
        outcome: { status: 'expired' as const },
        expectedMessage: 'OTP has expired. Please request a new one.',
      },
      {
        outcome: { status: 'max_attempts' as const },
        expectedMessage: 'Maximum OTP attempts exceeded. Please request a new one.',
      },
      {
        outcome: { status: 'invalid' as const, remainingAttempts: 3 },
        expectedMessage: 'Invalid OTP. 3 attempt(s) remaining.',
      },
    ])(
      'commits transaction and throws BadRequestException AFTER commit for outcome $outcome.status',
      async ({ outcome, expectedMessage }) => {
        const events: string[] = [];
        dataSource.transaction.mockImplementation(
          async (cb: (manager: EntityManager) => Promise<unknown>) => {
            events.push('tx-start');
            const txResult = await cb(txManager as unknown as EntityManager);
            events.push('tx-commit');
            return txResult;
          },
        );
        otpService.verifyAndConsumeOtp.mockResolvedValue(outcome);

        await expect(
          service.verifyEmail({
            email: 'john@example.com',
            code: '000000',
          }),
        ).rejects.toThrow(new BadRequestException(expectedMessage));

        expect(events).toEqual(['tx-start', 'tx-commit']);
        expect(txManager.findOne).not.toHaveBeenCalled();
        expect(txManager.save).not.toHaveBeenCalled();
      },
    );
  });

  describe('resendVerification', () => {
    it('returns neutral success message without creating OTP or emitting event for unknown email', async () => {
      userService.findByEmailWithPassword.mockResolvedValue(null);

      const result = await service.resendVerification('  unknown@Example.COM ');

      expect(userService.findByEmailWithPassword).toHaveBeenCalledWith('unknown@example.com');
      expect(otpService.createOtp).not.toHaveBeenCalled();
      expect(eventsService.emit).not.toHaveBeenCalled();
      expect(result.message).toBe(
        'If an unverified account exists for that email, a new verification code has been sent.',
      );
    });

    it('returns neutral success message without creating OTP or emitting event for already-active account', async () => {
      userService.findByEmailWithPassword.mockResolvedValue(makeUser({ isActive: true }));

      const result = await service.resendVerification('john@example.com');

      expect(otpService.createOtp).not.toHaveBeenCalled();
      expect(eventsService.emit).not.toHaveBeenCalled();
      expect(result.message).toBe(
        'If an unverified account exists for that email, a new verification code has been sent.',
      );
    });

    it('creates OTP and emits event for inactive unverified account', async () => {
      userService.findByEmailWithPassword.mockResolvedValue(makeUser({ isActive: false }));

      const result = await service.resendVerification('  JOHN@Example.com ');

      expect(otpService.createOtp).toHaveBeenCalledWith(
        'john@example.com',
        OtpPurposeEnum.REGISTER,
      );
      expect(eventsService.emit).toHaveBeenCalledWith(AppEventEnum.USER_VERIFICATION_OTP_REQUESTED, {
        email: 'john@example.com',
        otp: '654321',
        expiryMinutes: OTP_EXPIRY_MINUTES,
      });
      expect(result.message).toBe(
        'If an unverified account exists for that email, a new verification code has been sent.',
      );
    });
  });

  describe('login', () => {
    it('normalizes email and runs saveRefreshToken, updateLastLogin, and getOnboardingStatus in parallel', async () => {
      userService.findByEmailWithPassword.mockResolvedValue(makeUser({ isActive: true }));

      let active = 0;
      let maxConcurrent = 0;
      const trackConcurrency = async <T>(value: T): Promise<T> => {
        active += 1;
        maxConcurrent = Math.max(maxConcurrent, active);
        await new Promise<void>((resolve) => setImmediate(resolve));
        active -= 1;
        return value;
      };

      refreshTokenService.saveRefreshToken.mockImplementation(() => trackConcurrency(undefined));
      userService.updateLastLogin.mockImplementation(() => trackConcurrency(undefined));
      profileService.getOnboardingStatus.mockImplementation(() =>
        trackConcurrency({
          needsOnboarding: false,
          profileCompletion: 100,
          profile: {
            id: 'profile-id-1',
            displayName: 'John Doe',
            headline: 'Engineer',
            avatarUrl: null,
            visibility: VisibilityTypeEnum.PUBLIC,
          },
        }),
      );

      const result = await service.login(
        { email: '  JOHN@Example.COM ', password: 'StrongPassword1!' },
        { userAgent: 'jest', ipAddress: '127.0.0.1' },
      );

      expect(userService.findByEmailWithPassword).toHaveBeenCalledWith('john@example.com');
      expect(maxConcurrent).toBe(3);
      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'user-id-1',
          email: 'john@example.com',
          username: 'john_doe',
          role: UserRole.USER,
          profile: {
            id: 'profile-id-1',
            displayName: 'John Doe',
            headline: 'Engineer',
            avatarUrl: null,
            visibility: VisibilityTypeEnum.PUBLIC,
          },
        },
        needsOnboarding: false,
      });
    });

    it('throws UnauthorizedException for invalid password', async () => {
      userService.findByEmailWithPassword.mockResolvedValue(makeUser({ isActive: true }));
      jest.spyOn(passwordHelper, 'verifyPassword').mockResolvedValue(false);

      await expect(
        service.login({ email: 'john@example.com', password: 'wrong' }, {}),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('returns early cleanly without calling findValidTokenRecord when token is empty', async () => {
      const result = await service.logout('');

      expect(refreshTokenService.findValidTokenRecord).not.toHaveBeenCalled();
      expect(refreshTokenService.revokeByJti).not.toHaveBeenCalled();
      expect(result).toEqual({ message: 'Logged out successfully' });
    });

    it('revokes token when valid refresh token is provided', async () => {
      refreshTokenService.findValidTokenRecord.mockResolvedValue({ jti: 'jti-1' });

      const result = await service.logout('valid-refresh-token');

      expect(refreshTokenService.findValidTokenRecord).toHaveBeenCalledWith('valid-refresh-token');
      expect(refreshTokenService.revokeByJti).toHaveBeenCalledWith('jti-1');
      expect(result).toEqual({ message: 'Logged out successfully' });
    });
  });
});
