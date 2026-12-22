import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppFooter } from '../layout/AppFooter';
import { AppRoutes } from '../../consts/routes';

export interface ProfileNotFoundProps {
  username: string;
}

export const ProfileNotFound: React.FC<ProfileNotFoundProps> = ({ username }) => {
  const { t } = useTranslation('profile');

  return (
    <main className="flex-1 md:ml-72 min-h-[calc(100vh-64px)] flex flex-col justify-between bg-surface">
      <div className="flex-1 flex items-center justify-center p-6">
        <div
          className="bg-surface-container-lowest rounded-2xl border border-surface-variant p-10 text-center max-w-md w-full"
          style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}
        >
          <span
            className="material-symbols-outlined text-on-surface-variant/30 mb-3"
            style={{ fontSize: '56px' }}
          >
            person_off
          </span>
          <h1 className="text-xl font-bold text-on-surface mb-2">{t('page.notFound')}</h1>
          <p className="text-on-surface-variant text-sm mb-6">
            {t('page.notFoundMessage', { username })}
          </p>
          <Link
            to={AppRoutes.DISCOVERY}
            className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm hover:underline"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
              arrow_back
            </span>
            {t('page.backToDiscovery')}
          </Link>
        </div>
      </div>
      <AppFooter variant="compact" />
    </main>
  );
};
