import { useMutation } from '@tanstack/react-query';
import { OnboardingStatusResponse, UpdateOnboardingDto } from '@profilehub/types';
import { useAuth } from '../contexts/AuthContext';
import { profileAPI } from '../services/profile.service';

export function useOnboarding() {
  const { refreshUser } = useAuth();

  return useMutation<OnboardingStatusResponse, unknown, UpdateOnboardingDto>({
    mutationFn: (dto) => profileAPI.updateOnboarding(dto),
    onSuccess: async () => {
      await refreshUser();
    },
  });
}
