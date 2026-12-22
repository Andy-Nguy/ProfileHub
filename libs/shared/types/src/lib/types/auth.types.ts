export interface ILoginDto {
  email: string;
  password: string;
}

export interface IRegisterDto {
  username: string;
  email: string;
  password: string;
}

export interface IVerifyEmailDto {
  email: string;
  code: string;
}

export interface IResendVerificationDto {
  email: string;
}

export interface IAuthMeProfile {
  id: string;
  displayName: string;
  headline: string | null;
  avatarUrl: string | null;
  visibility: string;
}

export interface IAuthMeUser {
  id: string;
  email: string;
  username: string;
  role: string;
  profile?: IAuthMeProfile | null;
}

export interface IAuthMeResponse {
  authenticated: boolean;
  needsOnboarding: boolean;
  profileCompletion: number;
  user: IAuthMeUser;
}

export interface ILoginResponse {
  accessToken: string;
  user: IAuthMeUser;
  needsOnboarding: boolean;
}

export interface IRefreshResponse {
  accessToken: string;
}

export interface IMessageResponse {
  message: string;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  displayName?: string;
}

export interface AuthSession {
  accessToken?: string;
  user: AuthUser;
}
