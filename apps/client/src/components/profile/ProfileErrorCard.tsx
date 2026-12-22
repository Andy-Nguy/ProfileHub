import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppFooter } from '../layout/AppFooter';

export interface ProfileErrorCardProps {
  onRetry: () => void;
}

export const ProfileErrorCard: React.FC<ProfileErrorCardProps> = ({ onRetry }) => {
  const { t } = useTranslation('profile');

  return (
    <main className="flex-1 md:ml-72 min-h-[calc(100vh-64px)] flex flex-col justify-between bg-surface">
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-surface-container-lowest rounded-2xl border border-surface-variant p-10 text-center max-w-md w-full shadow-sm">
          <span
            className="material-symbols-outlined text-error/60 mb-3"
            style={{ fontSize: '48px' }}
          >
            error_outline
          </span>
          <h1 className="text-xl font-bold text-on-surface mb-2">{t('page.errorTitle')}</h1>
          <p className="text-on-surface-variant text-sm mb-6">{t('page.errorMessage')}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 bg-primary text-on-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-tint transition-colors"
          >
            {t('page.retry')}
          </button>
        </div>
      </div>
      <AppFooter variant="compact" />
    </main>
  );
};
