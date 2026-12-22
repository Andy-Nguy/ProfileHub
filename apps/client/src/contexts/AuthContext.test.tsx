import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@profilehub/types';
import { tokenStore } from '../lib/token-store';

const mockRefreshAccessToken = vi.fn();
const mockGetMe = vi.fn();
let unauthorizedListener: (() => void) | null = null;

vi.mock('../services/api.service', () => ({
  refreshAccessToken: (...args: unknown[]) => mockRefreshAccessToken(...args),
  onUnauthorized: (listener: () => void) => {
    unauthorizedListener = listener;
    return () => {
      if (unauthorizedListener === listener) {
        unauthorizedListener = null;
      }
    };
  },
}));

vi.mock('../services/auth-login.service', () => ({
  authAPI: {
    getMe: (...args: unknown[]) => mockGetMe(...args),
  },
}));

import { AuthProvider, useAuth } from './AuthContext';

const sampleUser: AuthUser = {
  id: 'u-1',
  email: 'alice@example.com',
  username: 'alice',
  displayName: 'Alice',
  role: 'user',
};

function createWrapper(queryClient: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    tokenStore.clear();
    unauthorizedListener = null;
    mockRefreshAccessToken.mockReset();
    mockGetMe.mockReset();
  });

  afterEach(() => {
    tokenStore.clear();
  });

  it('boots silently for guests when refresh fails with 401 and finishes loading', async () => {
    const queryClient = new QueryClient();
    mockRefreshAccessToken.mockImplementation(async () => {
      unauthorizedListener?.();
      throw new Error('Unauthorized');
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(tokenStore.get()).toBeNull();
    expect(mockGetMe).not.toHaveBeenCalled();
  });

  it('boots authenticated user when silent refresh and /auth/me succeed', async () => {
    const queryClient = new QueryClient();
    mockRefreshAccessToken.mockImplementation(async () => {
      tokenStore.set('boot-token');
      return 'boot-token';
    });
    mockGetMe.mockResolvedValue({
      user: sampleUser,
      needsOnboarding: true,
      profileCompletion: 25,
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(sampleUser);
    expect(result.current.needsOnboarding).toBe(true);
    expect(result.current.profileCompletion).toBe(25);
    expect(tokenStore.get()).toBe('boot-token');
  });

  it('rolls back tokenStore and user when authenticate() /auth/me fails', async () => {
    const queryClient = new QueryClient();
    mockRefreshAccessToken.mockRejectedValue(new Error('No cookie'));

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    mockGetMe.mockRejectedValueOnce(new Error('Me failed'));

    await expect(
      act(async () => {
        await result.current.authenticate('bad-token');
      }),
    ).rejects.toThrow('Me failed');

    expect(tokenStore.get()).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('clears tokenStore, resets state, and clears queryClient cache on deauthenticate()', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['profile', 'me'], { displayName: 'Alice' });

    mockRefreshAccessToken.mockImplementation(async () => {
      tokenStore.set('valid-token');
      return 'valid-token';
    });
    mockGetMe.mockResolvedValue({
      user: sampleUser,
      needsOnboarding: false,
      profileCompletion: 100,
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    await act(async () => {
      await result.current.deauthenticate();
    });

    expect(tokenStore.get()).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.needsOnboarding).toBe(false);
    expect(result.current.profileCompletion).toBe(0);
    expect(queryClient.getQueryData(['profile', 'me'])).toBeUndefined();
  });

  it('resets state when onUnauthorized fires mid-session', async () => {
    const queryClient = new QueryClient();
    mockRefreshAccessToken.mockImplementation(async () => {
      tokenStore.set('valid-token');
      return 'valid-token';
    });
    mockGetMe.mockResolvedValue({
      user: sampleUser,
      needsOnboarding: false,
      profileCompletion: 80,
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    act(() => {
      unauthorizedListener?.();
    });

    expect(tokenStore.get()).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.needsOnboarding).toBe(false);
    expect(result.current.profileCompletion).toBe(0);
  });
});
