import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

/**
 * Mail service implementation using Nodemailer.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly config: ConfigService) {
    const mailHost = this.config.get<string>('MAIL_HOST');
    const auth = {
      user: this.config.get<string>('MAIL_USER'),
      pass: this.config.get<string>('MAIL_PASS'),
    };

    this.transporter = mailHost
      ? nodemailer.createTransport({
          host: mailHost,
          port: Number(this.config.get<string | number>('MAIL_PORT', 587)),
          secure:
            this.config.get<string | boolean>('MAIL_SECURE') === true ||
            this.config.get<string>('MAIL_SECURE') === 'true',
          auth,
        })
      : nodemailer.createTransport({
          service: 'gmail',
          auth,
        });
  }

  /**
   * Send a verification OTP email.
   */
  async sendVerificationOtp(email: string, otp: string, expiryMinutes: number): Promise<void> {
    const mailOptions = {
      from: `"ProfileHub" <${this.config.get<string>('MAIL_USER')}>`,
      to: email,
      subject: 'ProfileHub — Verify Your Email',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
          <h2 style="color: #333; text-align: center;">Welcome to ProfileHub!</h2>
          <p style="font-size: 16px; color: #555;">Hello,</p>
          <p style="font-size: 16px; color: #555;">Thank you for registering. Please use the following verification code to complete your sign-up process:</p>
          <div style="text-align: center; margin: 30px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #1a73e8; background-color: #f1f3f4; padding: 10px 20px; border-radius: 5px;">${otp}</span>
          </div>
          <p style="font-size: 14px; color: #777;">This code will expire in ${expiryMinutes} minutes. If you did not request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #999; text-align: center;">&copy; 2026 ProfileHub. All rights reserved.</p>
        </div>
      `,
    };

    const isMailConfigured = Boolean(
      this.config.get<string>('MAIL_USER') && this.config.get<string>('MAIL_PASS'),
    );

    if (!isMailConfigured && this.config.get<string>('NODE_ENV') === 'development') {
      // Dev-only fallback: SMTP not configured, so surface the code locally.
      this.logger.warn(`MAIL_USER/MAIL_PASS not set; dev OTP for ${email}: ${otp}`);
      return;
    }

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log('Verification email dispatched');
    } catch (error) {
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error('Failed to send verification email', stack);
      throw new InternalServerErrorException(
        'Unable to send verification email. Please try again later.',
      );
    }
  }
}
