import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { OtpPurposeEnum } from '@profilehub/types';
import { OtpCodeEntity } from '../../entities/otp-code.entity';
import { generateOtp, hashOtp, verifyOtp } from '../../shared/helpers';

export const OTP_EXPIRY_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;

export type OtpVerificationOutcome =
  | { status: 'verified' }
  | { status: 'not_found' }
  | { status: 'expired' }
  | { status: 'max_attempts' }
  | { status: 'invalid'; remainingAttempts: number };

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    @InjectRepository(OtpCodeEntity)
    private readonly otpRepo: Repository<OtpCodeEntity>,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private getRepository(entityManager?: EntityManager): Repository<OtpCodeEntity> {
    return entityManager ? entityManager.getRepository(OtpCodeEntity) : this.otpRepo;
  }

  /**
   * Create a new OTP code for the given email and purpose.
   * Invalidates (marks used) any previous active OTPs for the same email+purpose.
   * Returns the raw OTP (to be sent via email) — never stored raw.
   */
  async createOtp(
    email: string,
    purpose: OtpPurposeEnum,
    entityManager?: EntityManager,
  ): Promise<string> {
    const normalizedEmail = this.normalizeEmail(email);
    const repo = this.getRepository(entityManager);

    // Invalidate any previously active OTPs for this email+purpose
    await repo.update({ email: normalizedEmail, purpose, isUsed: false }, { isUsed: true });

    const rawOtp = generateOtp();
    const codeHash = await hashOtp(rawOtp);

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + OTP_EXPIRY_MINUTES);

    const otpRecord = repo.create({
      email: normalizedEmail,
      codeHash,
      purpose,
      expiresAt,
    });

    await repo.save(otpRecord);

    this.logger.debug(`OTP created [${purpose}]`);
    return rawOtp;
  }

  /**
   * Verify an OTP code against stored hashes and return a discriminated outcome.
   *
   * Security checks:
   * 1. Find the latest unused OTP for email+purpose (with pessimistic_write lock inside tx)
   * 2. Return 'not_found' if absent
   * 3. Mark used and return 'expired' if expired
   * 4. Mark used and return 'max_attempts' if brute-force limit reached
   * 5. Use bcrypt.compare for constant-time comparison
   * 6. Increment attempt_count and return 'invalid' on mismatch (caller commits before throwing!)
   * 7. Mark as used and return 'verified' on success
   */
  async verifyAndConsumeOtp(
    email: string,
    code: string,
    purpose: OtpPurposeEnum,
    entityManager?: EntityManager,
  ): Promise<OtpVerificationOutcome> {
    const normalizedEmail = this.normalizeEmail(email);
    const repo = this.getRepository(entityManager);

    const otpRecord = await repo.findOne({
      where: { email: normalizedEmail, purpose, isUsed: false },
      order: { createdAt: 'DESC' },
      ...(entityManager ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });

    if (!otpRecord) {
      return { status: 'not_found' };
    }

    // Check expiry
    if (new Date() > otpRecord.expiresAt) {
      // Mark expired OTP as used to prevent further attempts
      await repo.update(otpRecord.id, { isUsed: true });
      return { status: 'expired' };
    }

    // Brute-force protection: max 5 attempts
    if (otpRecord.attemptCount >= MAX_OTP_ATTEMPTS) {
      await repo.update(otpRecord.id, { isUsed: true });
      return { status: 'max_attempts' };
    }

    // Constant-time comparison via bcrypt
    const isValid = await verifyOtp(code, otpRecord.codeHash);

    if (!isValid) {
      // Increment attempt counter — return outcome so caller commits before throwing
      await repo.increment({ id: otpRecord.id }, 'attemptCount', 1);

      const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - otpRecord.attemptCount - 1);
      return { status: 'invalid', remainingAttempts };
    }

    // Mark OTP as used (consumed)
    await repo.update(otpRecord.id, { isUsed: true });
    return { status: 'verified' };
  }
}
