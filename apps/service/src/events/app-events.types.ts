export enum AppEventEnum {
  USER_VERIFICATION_OTP_REQUESTED = 'auth.verification_otp_requested',
}

export interface IVerificationOtpRequestedPayload {
  email: string;
  otp: string;
  expiryMinutes: number;
}

export interface IAppEventMap {
  [AppEventEnum.USER_VERIFICATION_OTP_REQUESTED]: IVerificationOtpRequestedPayload;
}

export type AppEventWithMeta<K extends keyof IAppEventMap> = IAppEventMap[K] & {
  eventName: K;
  eventId: string;
  timestamp: Date;
};
