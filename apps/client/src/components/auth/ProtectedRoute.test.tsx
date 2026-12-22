import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppRoutes } from '../../consts/routes';
import { ProtectedRoute } from './ProtectedRoute';
import { GuestRoute } from './GuestRoute';

const mockUseAuth = vi.fn();

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function LocationEcho({ label }: { label: string }) {
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;
  return (
    <div>
      <span>{label}</span>
      <span data-testid="from-pathname">{state?.from?.pathname ?? ''}</span>
    </div>
  );
}

describe('ProtectedRoute & GuestRoute', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  describe('ProtectedRoute', () => {
    it('renders loader and does NOT redirect /onboarding when isLoading is true (even if authenticated)', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        isLoading: true,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.ONBOARDING]}>
          <Routes>
            <Route
              path={AppRoutes.ONBOARDING}
              element={
                <ProtectedRoute requireOnboarding={false}>
                  <div>Onboarding Content</div>
                </ProtectedRoute>
              }
            />
            <Route path={AppRoutes.DISCOVERY} element={<div>Discovery Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByText('Discovery Page')).not.toBeInTheDocument();
      expect(screen.queryByText('Onboarding Content')).not.toBeInTheDocument();
    });

    it('renders loader and does NOT redirect /onboarding when isLoading is true and unauthenticated', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        isLoading: true,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.ONBOARDING]}>
          <Routes>
            <Route
              path={AppRoutes.ONBOARDING}
              element={
                <ProtectedRoute requireOnboarding={false}>
                  <div>Onboarding Content</div>
                </ProtectedRoute>
              }
            />
            <Route path={AppRoutes.LOGIN} element={<div>Login Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
    });

    it('redirects unauthenticated user from /profile to /login preserving state.from', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        isLoading: false,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.PROFILE]}>
          <Routes>
            <Route
              path={AppRoutes.PROFILE}
              element={
                <ProtectedRoute>
                  <div>Profile Page</div>
                </ProtectedRoute>
              }
            />
            <Route path={AppRoutes.LOGIN} element={<LocationEcho label="Login Page" />} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Login Page')).toBeInTheDocument();
      expect(screen.getByTestId('from-pathname')).toHaveTextContent(AppRoutes.PROFILE);
      expect(screen.queryByText('Profile Page')).not.toBeInTheDocument();
    });

    it('redirects authenticated user with needsOnboarding=true from /discovery to /onboarding', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        isLoading: false,
        needsOnboarding: true,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.DISCOVERY]}>
          <Routes>
            <Route
              path={AppRoutes.DISCOVERY}
              element={
                <ProtectedRoute>
                  <div>Discovery Page</div>
                </ProtectedRoute>
              }
            />
            <Route path={AppRoutes.ONBOARDING} element={<div>Onboarding Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Onboarding Page')).toBeInTheDocument();
      expect(screen.queryByText('Discovery Page')).not.toBeInTheDocument();
    });

    it('redirects authenticated user with needsOnboarding=false from /onboarding to /discovery', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        isLoading: false,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.ONBOARDING]}>
          <Routes>
            <Route
              path={AppRoutes.ONBOARDING}
              element={
                <ProtectedRoute requireOnboarding={false}>
                  <div>Onboarding Page</div>
                </ProtectedRoute>
              }
            />
            <Route path={AppRoutes.DISCOVERY} element={<div>Discovery Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Discovery Page')).toBeInTheDocument();
      expect(screen.queryByText('Onboarding Page')).not.toBeInTheDocument();
    });
  });

  describe('GuestRoute', () => {
    it('renders loader while isLoading is true', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        isLoading: true,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.LOGIN]}>
          <Routes>
            <Route
              path={AppRoutes.LOGIN}
              element={
                <GuestRoute>
                  <div>Login Form</div>
                </GuestRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByText('Login Form')).not.toBeInTheDocument();
    });

    it('redirects authenticated user with needsOnboarding=false from /login to /discovery', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        isLoading: false,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.LOGIN]}>
          <Routes>
            <Route
              path={AppRoutes.LOGIN}
              element={
                <GuestRoute>
                  <div>Login Form</div>
                </GuestRoute>
              }
            />
            <Route path={AppRoutes.DISCOVERY} element={<div>Discovery Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Discovery Page')).toBeInTheDocument();
      expect(screen.queryByText('Login Form')).not.toBeInTheDocument();
    });

    it('redirects authenticated user with needsOnboarding=true from /login to /onboarding', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        isLoading: false,
        needsOnboarding: true,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.LOGIN]}>
          <Routes>
            <Route
              path={AppRoutes.LOGIN}
              element={
                <GuestRoute>
                  <div>Login Form</div>
                </GuestRoute>
              }
            />
            <Route path={AppRoutes.ONBOARDING} element={<div>Onboarding Page</div>} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Onboarding Page')).toBeInTheDocument();
      expect(screen.queryByText('Login Form')).not.toBeInTheDocument();
    });

    it('renders children when unauthenticated and not loading', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        isLoading: false,
        needsOnboarding: false,
      });

      render(
        <MemoryRouter initialEntries={[AppRoutes.LOGIN]}>
          <Routes>
            <Route
              path={AppRoutes.LOGIN}
              element={
                <GuestRoute>
                  <div>Login Form</div>
                </GuestRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText('Login Form')).toBeInTheDocument();
    });
  });
});
