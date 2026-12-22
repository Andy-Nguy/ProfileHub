import { ApiRoutePrefixesEnum, AuthApiRoutesEnum } from '@profilehub/types';
import { toast } from 'sonner';
import { tokenStore } from '../lib/token-store';

export interface ApiErrorResponse {
  data?: unknown;
  status?: number;
}

export class ApiError extends Error {
  response?: ApiErrorResponse;

  constructor(message: string, response?: ApiErrorResponse) {
    super(message);
    this.name = 'ApiError';
    this.response = response;
  }
}

function readMessageFromData(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('message' in data)) {
    return null;
  }

  const { message } = data as { message: unknown };
  if (Array.isArray(message)) {
    const joined = message.filter((item): item is string => typeof item === 'string').join(', ');
    return joined || null;
  }

  if (typeof message === 'string' && message.trim().length > 0) {
    return message;
  }

  return null;
}

export function extractErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (error instanceof ApiError) {
    return readMessageFromData(error.response?.data) ?? (error.message.trim() || fallback);
  }

  if (error instanceof Error) {
    return error.message.trim() || fallback;
  }

  return fallback;
}

// Backwards-compatible alias until callers migrate in Task 13
export function getErrorMessage(error: unknown, fallback = 'Request failed'): string {
  return extractErrorMessage(error, fallback);
}

export function notifyApiError(error: unknown, prefix?: string): void {
  const message = extractErrorMessage(error);
  toast.error(prefix ? `${prefix}: ${message}` : message);
}

// ── API Configuration ──────────────────────────────────────────────────────
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const AUTH_REFRESH_PATH = `/${ApiRoutePrefixesEnum.AUTH}/${AuthApiRoutesEnum.REFRESH}`;
const AUTH_SKIP_RETRY_PATHS: ReadonlyArray<string> = [
  AUTH_REFRESH_PATH,
  `/${ApiRoutePrefixesEnum.AUTH}/${AuthApiRoutesEnum.LOGIN}`,
  `/${ApiRoutePrefixesEnum.AUTH}/${AuthApiRoutesEnum.REGISTER}`,
  `/${ApiRoutePrefixesEnum.AUTH}/${AuthApiRoutesEnum.VERIFY_EMAIL}`,
];

// ── Unauthorized Listeners ─────────────────────────────────────────────────
const unauthorizedListeners = new Set<() => void>();

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function handleUnauthorized(): void {
  tokenStore.clear();
  for (const listener of unauthorizedListeners) {
    listener();
  }
}

// ── Token Refresh Mutex ────────────────────────────────────────────────────
// One in-flight /auth/refresh for the whole app (interceptor + AuthProvider
// bootstrap + React Strict Mode). Two parallel refreshes rotate the same cookie
// and the loser looks like a logout.
let refreshInFlight: Promise<string> | null = null;
let pendingAccessToken: string | null = null;

export function setPendingAccessToken(token: string | null): void {
  pendingAccessToken = token;
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return {};
  }
}

async function doRefreshOnce(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}${AUTH_REFRESH_PATH}`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseJsonSafely(response);
    if (response.status === 401 || response.status === 403) {
      handleUnauthorized();
    }
    throw new ApiError(readMessageFromData(errorData) ?? 'Refresh failed', {
      status: response.status,
      data: errorData,
    });
  }

  const data = await parseJsonSafely(response);
  const newToken =
    typeof data === 'object' &&
    data !== null &&
    'accessToken' in data &&
    typeof (data as { accessToken: unknown }).accessToken === 'string'
      ? (data as { accessToken: string }).accessToken
      : null;

  if (!newToken) {
    throw new ApiError('Refresh failed: missing access token', {
      status: response.status,
      data,
    });
  }

  tokenStore.set(newToken);
  return newToken;
}

/**
 * Rotate the refresh cookie and return a new access token.
 * Concurrent callers share one request.
 */
export function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = doRefreshOnce().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

class ApiClient {
  private readonly baseUrl = API_BASE_URL;

  private getAccessToken(): string | null {
    return tokenStore.get() ?? pendingAccessToken;
  }

  private getHeaders(customHeaders: Record<string, string> = {}): HeadersInit {
    const headers: Record<string, string> = { ...customHeaders };
    const token = this.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  private buildFetchOptions(method: string, body?: unknown): RequestInit {
    const customHeaders: Record<string, string> = {};
    const isFormData = body instanceof FormData;
    const hasBody = body !== undefined && body !== null;

    if (hasBody && !isFormData) {
      customHeaders['Content-Type'] = 'application/json';
    }

    return {
      method,
      headers: this.getHeaders(customHeaders),
      credentials: 'include',
      body: hasBody ? (isFormData ? body : JSON.stringify(body)) : undefined,
    };
  }

  async get<T>(url: string): Promise<{ data: T }> {
    return this.requestWithRetry<T>(url, 'GET');
  }

  async post<T>(url: string, body?: unknown): Promise<{ data: T }> {
    return this.requestWithRetry<T>(url, 'POST', body);
  }

  async put<T>(url: string, body?: unknown): Promise<{ data: T }> {
    return this.requestWithRetry<T>(url, 'PUT', body);
  }

  async patch<T>(url: string, body?: unknown): Promise<{ data: T }> {
    return this.requestWithRetry<T>(url, 'PATCH', body);
  }

  async delete<T>(url: string): Promise<{ data: T }> {
    return this.requestWithRetry<T>(url, 'DELETE');
  }

  /**
   * Core fetch with 401 -> refresh -> retry.
   * Does not hard-redirect to /login; AuthProvider / ProtectedRoute own that.
   */
  private async requestWithRetry<T>(
    url: string,
    method: string,
    body?: unknown,
  ): Promise<{ data: T }> {
    const isAuthEndpoint = AUTH_SKIP_RETRY_PATHS.some((path) => url.includes(path));

    const makeRequest = () => fetch(`${this.baseUrl}${url}`, this.buildFetchOptions(method, body));

    let response = await makeRequest();

    if (response.status === 401 && !isAuthEndpoint) {
      await refreshAccessToken();
      response = await makeRequest();
    }

    return this.handleResponse<T>(response);
  }

  private async handleResponse<T>(response: Response): Promise<{ data: T }> {
    const data = await parseJsonSafely(response);

    if (!response.ok) {
      const errorMessage = readMessageFromData(data) ?? (response.statusText || 'Request failed');

      throw new ApiError(errorMessage, {
        status: response.status,
        data,
      });
    }

    return { data: data as T };
  }
}

export const apiClient = new ApiClient();
