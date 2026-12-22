import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { AppRoutes } from '../../consts/routes';
import { FullScreenLoader } from '../shared/LottieLoader';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}

/**
 * ProtectedRoute - handles authentication and onboarding redirection.
 *
 * Always waits for bootstrap auth resolution before redirecting so refreshing
 * /onboarding or any protected route never bounces prematurely.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireOnboarding = true,
}) => {
  const { isAuthenticated, isLoading, needsOnboarding } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <FullScreenLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to={AppRoutes.LOGIN} state={{ from: location }} replace />;
  }

  if (requireOnboarding && needsOnboarding && location.pathname !== AppRoutes.ONBOARDING) {
    return <Navigate to={AppRoutes.ONBOARDING} replace />;
  }

  if (!needsOnboarding && location.pathname === AppRoutes.ONBOARDING) {
    return <Navigate to={AppRoutes.DISCOVERY} replace />;
  }

  return <>{children}</>;
};
