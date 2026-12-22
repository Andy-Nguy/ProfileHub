import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useLogin } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { extractErrorMessage } from '../services/api.service';
import { AppRoutes } from '../consts/routes';
import { Button } from '../components/shared/Button';
import { LanguageSwitcher } from '../components/shared/LanguageSwitcher';
import { Logo, LogoIcon } from '../components/shared/Logo';

function getSafeRedirectPath(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return undefined;
  }
  const { from } = state as { from?: unknown };
  if (typeof from !== 'object' || from === null || !('pathname' in from)) {
    return undefined;
  }
  const { pathname } = from as { pathname?: unknown };
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//') ||
    pathname === AppRoutes.LOGIN ||
    pathname === AppRoutes.REGISTER
  ) {
    return undefined;
  }
  return pathname;
}

export const LoginPage: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLogin();
  const { authenticate } = useAuth();
  const { t } = useTranslation(['auth', 'common']);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate(
      { email, password },
      {
        onSuccess: async (data) => {
          try {
            await authenticate(data.accessToken);
            if (data.needsOnboarding) {
              navigate(AppRoutes.ONBOARDING, { replace: true });
            } else {
              const target = getSafeRedirectPath(location.state) ?? AppRoutes.DISCOVERY;
              navigate(target, { replace: true });
            }
          } catch (err: unknown) {
            setError(extractErrorMessage(err, t('common:errorGeneric')));
          }
        },
        onError: (err: unknown) => {
          setError(extractErrorMessage(err, t('common:errorGeneric')));
        },
      },
    );
  };

  return (
    <div className="bg-surface text-on-surface h-screen w-screen overflow-hidden">
      <div className="flex h-full w-full">
        {/* Left Side: Branding & Value Prop */}
        <div className="hidden lg:flex flex-col justify-center items-center w-1/2 bg-primary-container text-on-primary p-gutter relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 50% 50%, #ffffff 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
          <motion.div
            className="z-10 max-w-md text-center space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex justify-center">
              <div className="p-4 bg-white/10 backdrop-blur-sm rounded-3xl border border-white/20 shadow-xl inline-block">
                <LogoIcon size={88} className="drop-shadow-lg" />
              </div>
            </div>
            <h1 className="font-display-lg text-display-lg text-on-primary font-bold">
              {t('auth:login.brandingHeading')}
            </h1>
            <p className="font-body-lg text-body-lg text-on-primary opacity-80 leading-relaxed">
              {t('auth:login.brandingSubtitle')}
            </p>
          </motion.div>
          <div className="absolute bottom-margin-desktop left-margin-desktop">
            <p className="font-label-lg text-label-lg font-bold tracking-widest opacity-60">
              PROHUB © 2024
            </p>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="flex w-full lg:w-1/2 justify-center items-center bg-surface p-margin-desktop md:p-12 overflow-y-auto">
          <motion.div
            className="w-full max-w-md space-y-8"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {/* Language switcher (top-right of form area) */}
            <div className="flex justify-end">
              <LanguageSwitcher />
            </div>

            {/* Header */}
            <div className="space-y-unit text-center lg:text-left">
              <div className="flex justify-center lg:justify-start mb-4">
                <Logo size="md" />
              </div>
              <h2 className="font-headline-lg text-headline-lg font-bold text-on-surface">
                {t('auth:login.title')}
              </h2>
              <p className="font-body-lg text-body-lg text-on-surface-variant">
                {t('auth:login.subtitle')}
              </p>
            </div>

            {/* Form */}
            <form className="space-y-6 mt-8" onSubmit={handleLogin}>
              {error && (
                <div className="bg-error-container text-on-error-container p-3 rounded-lg text-sm font-medium">
                  {error}
                </div>
              )}

              {/* Email Input */}
              <div className="relative group">
                <label
                  className="absolute -top-2.5 left-3 bg-surface px-1 font-label-lg text-label-lg text-primary transition-all group-focus-within:text-primary"
                  htmlFor="email"
                >
                  {t('auth:login.emailLabel')}
                </label>
                <input
                  className="w-full bg-surface border-2 border-primary rounded-lg px-4 py-3 font-body-lg text-body-lg text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                  id="email"
                  placeholder={t('auth:login.emailPlaceholder')}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              {/* Password Input */}
              <div className="relative group">
                <label
                  className="absolute -top-2.5 left-3 bg-surface px-1 font-label-lg text-label-lg text-on-surface-variant group-focus-within:text-primary transition-all"
                  htmlFor="password"
                >
                  {t('auth:login.passwordLabel')}
                </label>
                <input
                  className="w-full bg-surface border border-outline rounded-lg px-4 py-3 font-body-lg text-body-lg text-on-surface focus:outline-none focus:border-primary focus:border-2 transition-all pr-12"
                  id="password"
                  placeholder="••••••••"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-on-surface-variant hover:text-primary transition-colors"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <span className="material-symbols-outlined">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>

              <div className="flex justify-end">
                <a
                  className="font-label-lg text-label-lg text-primary hover:underline transition-colors"
                  href="#"
                >
                  {t('auth:login.forgotPassword')}
                </a>
              </div>

              <Button
                type="submit"
                className="w-full justify-center gap-2 bg-primary text-on-primary font-label-lg text-label-lg py-4 px-6 rounded-full hover:bg-surface-tint shadow-sm elevation-1 hover:shadow-md transition-all duration-200"
                isLoading={loginMutation.isPending}
                loadingText={t('auth:login.submittingButton')}
              >
                {t('auth:login.submitButton')}
              </Button>
            </form>

            {/* Divider */}
            <div className="flex items-center space-x-4 my-8">
              <div className="flex-1 border-t border-outline-variant"></div>
              <span className="font-label-lg text-label-lg text-on-surface-variant">
                {t('common:orContinueWith')}
              </span>
              <div className="flex-1 border-t border-outline-variant"></div>
            </div>

            {/* Social Auth */}
            <div className="grid grid-cols-2 gap-4">
              <button
                className="w-full flex items-center justify-center gap-3 border border-outline-variant bg-surface text-on-surface font-label-lg text-label-lg py-3 px-4 rounded-full hover:bg-surface-container-high transition-colors"
                type="button"
              >
                <img
                  alt="Google"
                  className="w-5 h-5"
                  src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png"
                />
                <span>Google</span>
              </button>
              <button
                className="w-full flex items-center justify-center gap-3 border border-outline-variant bg-surface text-on-surface font-label-lg text-label-lg py-3 px-4 rounded-full hover:bg-surface-container-high transition-colors"
                type="button"
              >
                <img
                  alt="GitHub"
                  className="w-5 h-5 filter dark:invert"
                  src="https://cdn-icons-png.flaticon.com/512/25/25231.png"
                />
                <span>GitHub</span>
              </button>
            </div>

            {/* Registration Link */}
            <p className="text-center font-body-lg text-body-lg text-on-surface-variant mt-8">
              {t('auth:login.noAccount')}{' '}
              <Link className="text-primary hover:underline font-bold" to={AppRoutes.REGISTER}>
                {t('auth:login.createAccount')}
              </Link>
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
