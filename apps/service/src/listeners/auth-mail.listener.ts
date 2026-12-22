import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AppEventEnum, AppEventWithMeta } from '../events/app-events.types';
import { MailService } from '../modules/mail/mail.service';

@Injectable()
export class AuthMailListener {
  private readonly logger = new Logger(AuthMailListener.name);

  constructor(private readonly mailService: MailService) {}

  @OnEvent(AppEventEnum.USER_VERIFICATION_OTP_REQUESTED, { async: true })
  async handleVerificationOtpRequested(
    event: AppEventWithMeta<AppEventEnum.USER_VERIFICATION_OTP_REQUESTED>,
  ): Promise<void> {
    try {
      await this.mailService.sendVerificationOtp(event.email, event.otp, event.expiryMinutes);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Async verification OTP email failed [eventId=${event.eventId}]: ${message}`,
        stack,
      );
    }
  }
}
