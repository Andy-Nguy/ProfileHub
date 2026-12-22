import {
  ApiRoutePrefixesEnum,
  AuthApiRoutesEnum,
  IAuthMeResponse,
  ILoginDto,
  ILoginResponse,
  IMessageResponse,
  IRefreshResponse,
  IRegisterDto,
  IVerifyEmailDto,
} from '@profilehub/types';
import { apiClient, refreshAccessToken } from './api.service';

const AUTH_BASE = `/${ApiRoutePrefixesEnum.AUTH}`;

export const authAPI = {
  login: async ({ email, password }: ILoginDto): Promise<ILoginResponse> => {
    const response = await apiClient.post<ILoginResponse>(
      `${AUTH_BASE}/${AuthApiRoutesEnum.LOGIN}`,
      { email, password },
    );
    return response.data;
  },

  register: async ({ username, email, password }: IRegisterDto): Promise<IMessageResponse> => {
    const response = await apiClient.post<IMessageResponse>(
      `${AUTH_BASE}/${AuthApiRoutesEnum.REGISTER}`,
      { username, email, password },
    );
    return response.data;
  },

  verifyEmail: async ({ email, code }: IVerifyEmailDto): Promise<IMessageResponse> => {
    const response = await apiClient.post<IMessageResponse>(
      `${AUTH_BASE}/${AuthApiRoutesEnum.VERIFY_EMAIL}`,
      { email, code },
    );
    return response.data;
  },

  refresh: async (): Promise<IRefreshResponse> => {
    const accessToken = await refreshAccessToken();
    return { accessToken };
  },

  logout: async (): Promise<IMessageResponse> => {
    const response = await apiClient.post<IMessageResponse>(
      `${AUTH_BASE}/${AuthApiRoutesEnum.LOGOUT}`,
    );
    return response.data;
  },

  getMe: async (): Promise<IAuthMeResponse> => {
    const response = await apiClient.get<IAuthMeResponse>(`${AUTH_BASE}/${AuthApiRoutesEnum.ME}`);
    return response.data;
  },
};
