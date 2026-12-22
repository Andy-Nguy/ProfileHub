import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { AppRoutes } from '../../consts/routes';
import { FullScreenLoader } from '../shared/LottieLoader';

interface GuestRouteProps {
  children: React.ReactNode;
}

/**
 * GuestRoute - keeps authenticated users out of /login and /register.
 */
export const GuestRoute: React.FC<GuestRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, needsOnboarding } = useAuth();

  if (isLoading) {
    return <FullScreenLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={needsOnboarding ? AppRoutes.ONBOARDING : AppRoutes.DISCOVERY} replace />;
  }

  return <>{children}</>;
};
