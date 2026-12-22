import { useQuery, useMutation } from '@tanstack/react-query';
import { ILoginDto, IRegisterDto, IVerifyEmailDto } from '@profilehub/types';
import { authAPI } from '../services/auth-login.service';
import { profileAPI } from '../services/profile.service';

// ── Auth ────────────────────────────────
// Callers (LoginPage, RegisterPage, TopAppBar) own inline error/success
// display and redirects so mutations never emit duplicate toasts.
export function useLogin() {
  return useMutation({
    mutationFn: (credentials: ILoginDto) => authAPI.login(credentials),
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (userData: IRegisterDto) => authAPI.register(userData),
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: (verificationData: IVerifyEmailDto) => authAPI.verifyEmail(verificationData),
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => authAPI.logout(),
  });
}

// ── Discovery Feed ──────────────────────
export function useDiscoveryFeed(page = 1, limit = 20, search = '') {
  return useQuery({
    queryKey: ['discovery', page, limit, search],
    queryFn: () => profileAPI.getDiscoveryFeed(page, limit, search || undefined),
    staleTime: 30_000,
  });
}
