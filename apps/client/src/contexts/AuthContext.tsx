import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthUser } from '@profilehub/types';
import { authAPI } from '../services/auth-login.service';
import { onUnauthorized, refreshAccessToken } from '../services/api.service';
import { tokenStore } from '../lib/token-store';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  needsOnboarding: boolean;
  profileCompletion: number;
  authenticate(accessToken: string): Promise<void>;
  deauthenticate(): Promise<void>;
  refreshUser(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [profileCompletion, setProfileCompletion] = useState(0);
  // Monotonic counter prevents a stale in-flight boot/refresh response from
  // overwriting a newer login or logout transition.
  const authEpochRef = useRef(0);

  const resetAuthState = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setNeedsOnboarding(false);
    setProfileCompletion(0);
  }, []);

  const fetchAndApplyMe = useCallback(async () => {
    const meRes = await authAPI.getMe();
    if (!meRes?.user) {
      resetAuthState();
      return null;
    }
    setUser(meRes.user);
    setNeedsOnboarding(meRes.needsOnboarding ?? false);
    setProfileCompletion(meRes.profileCompletion ?? 0);
    return meRes;
  }, [resetAuthState]);

  // ── Subscribe to mid-session refresh failures ────────────────────────
  useEffect(() => {
    return onUnauthorized(() => {
      authEpochRef.current += 1;
      resetAuthState();
      setIsLoading(false);
    });
  }, [resetAuthState]);

  // ── Silent RAM boot via HttpOnly refresh cookie ──────────────────────
  useEffect(() => {
    let cancelled = false;
    const epoch = authEpochRef.current;

    const init = async () => {
      setIsLoading(true);
      try {
        await refreshAccessToken();
        if (cancelled || epoch !== authEpochRef.current) {
          return;
        }
        const meRes = await authAPI.getMe();
        if (cancelled || epoch !== authEpochRef.current) {
          return;
        }
        if (meRes?.user) {
          setUser(meRes.user);
          setNeedsOnboarding(meRes.needsOnboarding ?? false);
          setProfileCompletion(meRes.profileCompletion ?? 0);
        } else {
          resetAuthState();
        }
      } catch {
        // Guests have no refresh cookie — fail silently with zero toast.
        if (!cancelled && epoch === authEpochRef.current) {
          resetAuthState();
        }
      } finally {
        if (!cancelled && epoch === authEpochRef.current) {
          setIsLoading(false);
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [resetAuthState]);

  // ── Public methods ───────────────────────────────────────────────────

  const authenticate = useCallback(
    async (accessToken: string): Promise<void> => {
      authEpochRef.current += 1;
      const epoch = authEpochRef.current;
      tokenStore.set(accessToken);
      setIsLoading(true);
      try {
        const meRes = await authAPI.getMe();
        if (epoch !== authEpochRef.current) {
          return;
        }
        if (!meRes?.user) {
          resetAuthState();
          throw new Error('Failed to load authenticated user profile');
        }
        setUser(meRes.user);
        setNeedsOnboarding(meRes.needsOnboarding ?? false);
        setProfileCompletion(meRes.profileCompletion ?? 0);
      } catch (err) {
        if (epoch === authEpochRef.current) {
          resetAuthState();
        }
        throw err;
      } finally {
        if (epoch === authEpochRef.current) {
          setIsLoading(false);
        }
      }
    },
    [resetAuthState],
  );

  const deauthenticate = useCallback(async (): Promise<void> => {
    authEpochRef.current += 1;
    resetAuthState();
    queryClient.clear();
  }, [queryClient, resetAuthState]);

  const refreshUser = useCallback(async (): Promise<void> => {
    await fetchAndApplyMe();
  }, [fetchAndApplyMe]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        needsOnboarding,
        profileCompletion,
        authenticate,
        deauthenticate,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
