import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ICreateSkillDto } from '@profilehub/types';
import { notifyApiError } from '../services/api.service';
import { profileAPI } from '../services/profile.service';
import { profileKeys, useProfileMutations } from './useProfile';

vi.mock('../services/api.service', () => ({
  notifyApiError: vi.fn(),
}));

vi.mock('../services/profile.service', () => ({
  profileAPI: {
    getMyProfile: vi.fn(),
    getPublicProfile: vi.fn(),
    updateProfile: vi.fn(),
    addSkill: vi.fn(),
    deleteSkill: vi.fn(),
    addExperience: vi.fn(),
    updateExperience: vi.fn(),
    deleteExperience: vi.fn(),
    addEducation: vi.fn(),
    updateEducation: vi.fn(),
    deleteEducation: vi.fn(),
    uploadAvatar: vi.fn(),
  },
}));

describe('useProfileMutations', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('invalidates profileKeys.all on mutation success', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    vi.mocked(profileAPI.addSkill).mockResolvedValue({ success: true });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useProfileMutations(), { wrapper });

    await act(async () => {
      await result.current.addSkill.mutateAsync({
        name: 'TypeScript',
        category: 'technical' as ICreateSkillDto['category'],
      });
    });

    expect(profileAPI.addSkill).toHaveBeenCalledWith({
      name: 'TypeScript',
      category: 'technical',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: profileKeys.all });
    expect(notifyApiError).not.toHaveBeenCalled();
  });

  it('calls notifyApiError once on mutation failure', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const err = new Error('Server error');
    vi.mocked(profileAPI.deleteSkill).mockRejectedValue(err);

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useProfileMutations(), { wrapper });

    await act(async () => {
      await expect(result.current.deleteSkill.mutateAsync('skill-1')).rejects.toThrow(
        'Server error',
      );
    });

    expect(notifyApiError).toHaveBeenCalledTimes(1);
    expect(notifyApiError).toHaveBeenCalledWith(err);
  });
});
