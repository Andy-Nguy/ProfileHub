import { Logger } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { OtpPurposeEnum } from '@profilehub/types';
import { OtpCodeEntity } from '../../entities/otp-code.entity';
import * as otpHelper from '../../shared/helpers/otp.helper';
import { OtpService } from './otp.service';

describe('OtpService', () => {
  let service: OtpService;
  let defaultRepo: {
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    increment: jest.Mock;
  };
  let txRepo: {
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    increment: jest.Mock;
  };
  let entityManager: {
    getRepository: jest.Mock;
  };

  const buildOtpRecord = (overrides: Partial<OtpCodeEntity> = {}): OtpCodeEntity => ({
    id: 'otp-id-1',
    email: 'user@example.com',
    codeHash: 'hashed-otp',
    purpose: OtpPurposeEnum.REGISTER,
    expiresAt: new Date(Date.now() + 5 * 60_000),
    attemptCount: 0,
    isUsed: false,
    resendCount: 0,
    lastSentAt: null,
    createdAt: new Date(),
    ...overrides,
  });

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);

    jest.spyOn(otpHelper, 'generateOtp').mockReturnValue('123456');
    jest.spyOn(otpHelper, 'hashOtp').mockResolvedValue('hashed-123456');
    jest.spyOn(otpHelper, 'verifyOtp').mockResolvedValue(true);

    defaultRepo = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((data: Partial<OtpCodeEntity>) => ({ ...data })),
      save: jest.fn().mockImplementation(async (entity: Partial<OtpCodeEntity>) => entity),
      findOne: jest.fn(),
      increment: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    txRepo = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((data: Partial<OtpCodeEntity>) => ({ ...data })),
      save: jest.fn().mockImplementation(async (entity: Partial<OtpCodeEntity>) => entity),
      findOne: jest.fn(),
      increment: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    entityManager = {
      getRepository: jest.fn().mockReturnValue(txRepo),
    };

    service = new OtpService(defaultRepo as unknown as Repository<OtpCodeEntity>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('createOtp', () => {
    it('invalidates prior unused OTPs and saves new hashed OTP using passed EntityManager repo', async () => {
      const rawOtp = await service.createOtp(
        '  User@Example.COM  ',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(rawOtp).toBe('123456');
      expect(entityManager.getRepository).toHaveBeenCalledWith(OtpCodeEntity);
      expect(txRepo.update).toHaveBeenCalledWith(
        { email: 'user@example.com', purpose: OtpPurposeEnum.REGISTER, isUsed: false },
        { isUsed: true },
      );
      expect(txRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'user@example.com',
          codeHash: 'hashed-123456',
          purpose: OtpPurposeEnum.REGISTER,
          expiresAt: expect.any(Date),
        }),
      );
      expect(txRepo.save).toHaveBeenCalledTimes(1);

      expect(defaultRepo.update).not.toHaveBeenCalled();
      expect(defaultRepo.create).not.toHaveBeenCalled();
      expect(defaultRepo.save).not.toHaveBeenCalled();
    });

    it('uses default repository and normalizes email when no EntityManager is passed', async () => {
      await service.createOtp('  MIXED@Case.Test ', OtpPurposeEnum.REGISTER);

      expect(defaultRepo.update).toHaveBeenCalledWith(
        { email: 'mixed@case.test', purpose: OtpPurposeEnum.REGISTER, isUsed: false },
        { isUsed: true },
      );
      expect(defaultRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('verifyAndConsumeOtp', () => {
    it('acquires pessimistic_write lock, marks OTP used, and returns verified outcome on valid match inside transaction', async () => {
      txRepo.findOne.mockResolvedValue(buildOtpRecord());

      const outcome = await service.verifyAndConsumeOtp(
        '  USER@Example.com ',
        '123456',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(outcome).toEqual({ status: 'verified' });
      expect(entityManager.getRepository).toHaveBeenCalledWith(OtpCodeEntity);
      expect(txRepo.findOne).toHaveBeenCalledWith({
        where: { email: 'user@example.com', purpose: OtpPurposeEnum.REGISTER, isUsed: false },
        order: { createdAt: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(txRepo.update).toHaveBeenCalledWith('otp-id-1', { isUsed: true });
      expect(defaultRepo.findOne).not.toHaveBeenCalled();
      expect(defaultRepo.update).not.toHaveBeenCalled();
    });

    it('does not request pessimistic_write lock when no EntityManager is passed', async () => {
      defaultRepo.findOne.mockResolvedValue(buildOtpRecord());

      const outcome = await service.verifyAndConsumeOtp(
        'user@example.com',
        '123456',
        OtpPurposeEnum.REGISTER,
      );

      expect(outcome).toEqual({ status: 'verified' });
      expect(defaultRepo.findOne).toHaveBeenCalledWith({
        where: { email: 'user@example.com', purpose: OtpPurposeEnum.REGISTER, isUsed: false },
        order: { createdAt: 'DESC' },
      });
      expect(defaultRepo.update).toHaveBeenCalledWith('otp-id-1', { isUsed: true });
    });

    it('increments attemptCount and returns invalid outcome without throwing on wrong code', async () => {
      jest.spyOn(otpHelper, 'verifyOtp').mockResolvedValue(false);
      txRepo.findOne.mockResolvedValue(buildOtpRecord({ attemptCount: 1 }));

      const outcome = await service.verifyAndConsumeOtp(
        'user@example.com',
        '000000',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(outcome).toEqual({ status: 'invalid', remainingAttempts: 3 });
      expect(txRepo.increment).toHaveBeenCalledWith({ id: 'otp-id-1' }, 'attemptCount', 1);
      expect(txRepo.update).not.toHaveBeenCalled();
    });

    it('marks OTP as used and returns expired outcome without throwing when expired', async () => {
      txRepo.findOne.mockResolvedValue(
        buildOtpRecord({ expiresAt: new Date(Date.now() - 60_000) }),
      );

      const outcome = await service.verifyAndConsumeOtp(
        'user@example.com',
        '123456',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(outcome).toEqual({ status: 'expired' });
      expect(txRepo.update).toHaveBeenCalledWith('otp-id-1', { isUsed: true });
    });

    it('marks OTP as used and returns max_attempts outcome without throwing when max attempts exceeded', async () => {
      txRepo.findOne.mockResolvedValue(buildOtpRecord({ attemptCount: 5 }));

      const outcome = await service.verifyAndConsumeOtp(
        'user@example.com',
        '123456',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(outcome).toEqual({ status: 'max_attempts' });
      expect(txRepo.update).toHaveBeenCalledWith('otp-id-1', { isUsed: true });
    });

    it('returns not_found outcome without throwing when no active OTP exists', async () => {
      txRepo.findOne.mockResolvedValue(null);

      const outcome = await service.verifyAndConsumeOtp(
        'user@example.com',
        '123456',
        OtpPurposeEnum.REGISTER,
        entityManager as unknown as EntityManager,
      );

      expect(outcome).toEqual({ status: 'not_found' });
    });
  });
});
