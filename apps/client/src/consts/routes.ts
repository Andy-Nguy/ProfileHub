export enum AppRoutes {
  HOME = '/',
  LOGIN = '/login',
  REGISTER = '/register',
  ONBOARDING = '/onboarding',
  DISCOVERY = '/discovery',
  PROFILE = '/profile',
  PUBLIC_PROFILE = '/u/:username',
  MESSAGES = '/messages',
  NETWORK = '/network',
  RESOURCES = '/resources',
  ANALYTICS = '/analytics',
  SETTINGS = '/settings',
}

export const DASHBOARD_NAV_ITEMS: ReadonlyArray<{ labelKey: string; to: string; icon: string }> = [
  { icon: 'account_circle', labelKey: 'nav.myProfile', to: AppRoutes.PROFILE },
  { icon: 'explore', labelKey: 'nav.discover', to: AppRoutes.DISCOVERY },
  { icon: 'mail', labelKey: 'nav.messages', to: AppRoutes.MESSAGES },
  { icon: 'insights', labelKey: 'nav.analytics', to: AppRoutes.ANALYTICS },
  { icon: 'settings', labelKey: 'nav.settings', to: AppRoutes.SETTINGS },
];
