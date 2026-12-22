import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { toast } from 'sonner';
import {
  ApiError,
  apiClient,
  extractErrorMessage,
  notifyApiError,
  onUnauthorized,
  refreshAccessToken,
} from './api.service';
import { tokenStore } from '../lib/token-store';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api.service', () => {
  let getItemSpy: ReturnType<typeof vi.fn>;
  let setItemSpy: ReturnType<typeof vi.fn>;
  let removeItemSpy: ReturnType<typeof vi.fn>;
  let fetchMock: ReturnType<typeof vi.fn>;
  let originalLocalStorageDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    tokenStore.clear();
    originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    getItemSpy = vi.fn(() => null);
    setItemSpy = vi.fn();
    removeItemSpy = vi.fn();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: getItemSpy,
        setItem: setItemSpy,
        removeItem: removeItemSpy,
        clear: vi.fn(),
        key: vi.fn(() => null),
        length: 0,
      } satisfies Storage,
    });
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(toast.error).mockClear();
  });

  afterEach(() => {
    if (originalLocalStorageDescriptor) {
      Object.defineProperty(window, 'localStorage', originalLocalStorageDescriptor);
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('deduplicates concurrent 401 refresh calls, updates tokenStore, and replays both requests with the new Bearer token', async () => {
    tokenStore.set('expired-token');

    let resolveRefresh!: (res: Response) => void;
    const refreshPromise = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });

    const authHeadersByUrl: Record<string, string[]> = {};

    fetchMock.mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      const auth = headers.get('Authorization') ?? '';

      if (url.endsWith('/auth/refresh')) {
        return refreshPromise;
      }

      authHeadersByUrl[url] = authHeadersByUrl[url] ?? [];
      authHeadersByUrl[url].push(auth);

      if (auth === 'Bearer fresh-token') {
        return Promise.resolve(jsonResponse({ ok: true, url }, 200));
      }

      return Promise.resolve(jsonResponse({ message: 'Unauthorized' }, 401));
    });

    const p1 = apiClient.get<{ ok: boolean; url: string }>('/profiles/mine');
    const p2 = apiClient.get<{ ok: boolean; url: string }>('/auth/me');

    // Wait until both initial requests hit fetch and triggered the shared refresh
    await vi.waitFor(() => {
      const refreshCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh'));
      expect(refreshCalls).toHaveLength(1);
    });

    resolveRefresh(jsonResponse({ accessToken: 'fresh-token' }, 200));

    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1.data.ok).toBe(true);
    expect(r2.data.ok).toBe(true);

    const refreshCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
    expect(refreshCalls[0][1]?.method).toBe('POST');
    expect(refreshCalls[0][1]?.credentials).toBe('include');

    expect(tokenStore.get()).toBe('fresh-token');

    for (const url of Object.keys(authHeadersByUrl)) {
      expect(authHeadersByUrl[url]).toEqual(['Bearer expired-token', 'Bearer fresh-token']);
    }

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();
  });

  it.each([401, 403])(
    'clears tokenStore and notifies onUnauthorized listeners when refresh fails with %i',
    async (status) => {
      tokenStore.set('stale-token');
      const listener = vi.fn();
      const unsubscribe = onUnauthorized(listener);

      fetchMock.mockImplementation((input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(jsonResponse({ message: 'Forbidden or expired' }, status));
        }
        return Promise.resolve(jsonResponse({ message: 'Unauthorized' }, 401));
      });

      await expect(apiClient.get('/profiles/mine')).rejects.toBeInstanceOf(ApiError);

      expect(tokenStore.get()).toBeNull();
      expect(listener).toHaveBeenCalledTimes(1);

      expect(getItemSpy).not.toHaveBeenCalled();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(removeItemSpy).not.toHaveBeenCalled();

      unsubscribe();
      tokenStore.set('another-stale-token');
      await expect(refreshAccessToken()).rejects.toBeInstanceOf(ApiError);
      expect(tokenStore.get()).toBeNull();
      expect(listener).toHaveBeenCalledTimes(1);
    },
  );

  it('never touches window.localStorage during apiClient.get, refreshAccessToken, and failure handling', async () => {
    tokenStore.set('tok-1');
    fetchMock.mockResolvedValueOnce(jsonResponse({ id: '1' }, 200));
    await apiClient.get('/profiles/mine');

    fetchMock.mockResolvedValueOnce(jsonResponse({ accessToken: 'tok-2' }, 200));
    const refreshed = await refreshAccessToken();
    expect(refreshed).toBe('tok-2');
    expect(tokenStore.get()).toBe('tok-2');

    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'Boom' }, 500));
    await expect(apiClient.get('/profiles/mine')).rejects.toBeInstanceOf(ApiError);

    expect(getItemSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();
  });

  describe('extractErrorMessage', () => {
    it('handles ApiError with string message', () => {
      const err = new ApiError('Fallback', { status: 400, data: { message: 'Bad input' } });
      expect(extractErrorMessage(err)).toBe('Bad input');
    });

    it('handles ApiError with string[] message', () => {
      const err = new ApiError('Fallback', {
        status: 400,
        data: { message: ['email must be valid', 'password too short'] },
      });
      expect(extractErrorMessage(err)).toBe('email must be valid, password too short');
    });

    it('handles ApiError with no data.message using error.message', () => {
      const err = new ApiError('Gateway timeout', { status: 504 });
      expect(extractErrorMessage(err)).toBe('Gateway timeout');
    });

    it('handles native TypeError network errors', () => {
      const err = new TypeError('Failed to fetch');
      expect(extractErrorMessage(err)).toBe('Failed to fetch');
    });

    it('handles standard Error instances', () => {
      expect(extractErrorMessage(new Error('boom'))).toBe('boom');
    });

    it('falls back cleanly for unknown values', () => {
      expect(extractErrorMessage(null, 'Custom fallback')).toBe('Custom fallback');
      expect(extractErrorMessage(undefined)).toBe('Request failed');
      expect(extractErrorMessage({ weird: true }, 'Oops')).toBe('Oops');
    });
  });

  it('notifyApiError calls toast.error with optional prefix', () => {
    const err = new ApiError('Save failed', { status: 400, data: { message: 'Invalid field' } });
    notifyApiError(err);
    expect(toast.error).toHaveBeenCalledWith('Invalid field');

    notifyApiError(err, 'Update profile');
    expect(toast.error).toHaveBeenCalledWith('Update profile: Invalid field');
  });
});
