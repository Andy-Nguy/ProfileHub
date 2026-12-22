import React from 'react';
import { useTranslation } from 'react-i18next';
import { M3Card } from './M3Card';

export interface AboutCardProps {
  bio: string;
  isOwnProfile: boolean;
  onEdit: () => void;
}

export const AboutCard: React.FC<AboutCardProps> = ({ bio, isOwnProfile, onEdit }) => {
  const { t } = useTranslation('profile');

  return (
    <M3Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-title-lg text-title-lg text-on-surface">{t('page.about')}</h3>
        {isOwnProfile && (
          <button
            type="button"
            onClick={onEdit}
            className="text-on-surface-variant hover:text-primary hover:bg-surface-container-high rounded-full p-1.5 transition-colors"
            aria-label={t('page.editAbout')}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              edit
            </span>
          </button>
        )}
      </div>
      <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">{bio}</p>
    </M3Card>
  );
};
