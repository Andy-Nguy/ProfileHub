import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppRoutes } from '../../consts/routes';
import { EndorsementButton } from './EndorsementButton';

export interface ProfileActionRowProps {
  isOwnProfile: boolean;
  isNewProfile: boolean;
  likesCount: number;
  onEdit: () => void;
  onShare: () => void;
}

export const ProfileActionRow: React.FC<ProfileActionRowProps> = ({
  isOwnProfile,
  isNewProfile,
  likesCount,
  onEdit,
  onShare,
}) => {
  const { t } = useTranslation('profile');

  return (
    <div className="flex items-center justify-end gap-3 mt-4">
      {isOwnProfile ? (
        <>
          <button
            type="button"
            onClick={onEdit}
            className="flex items-center gap-2 bg-primary text-on-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-tint transition-all shadow-sm"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              {isNewProfile ? 'bolt' : 'edit'}
            </span>
            {isNewProfile ? t('page.completeProfile') : t('page.editProfile')}
          </button>

          <button
            type="button"
            onClick={onShare}
            className="flex items-center gap-2 border border-outline-variant text-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-container-low transition-colors"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              share
            </span>
            {t('page.share')}
          </button>
        </>
      ) : (
        <>
          <Link
            to={AppRoutes.DISCOVERY}
            className="flex items-center gap-1.5 border border-outline-variant text-on-surface-variant hover:text-on-surface font-label-lg text-label-lg px-4 py-2 rounded-full hover:bg-surface-container-low transition-colors mr-auto"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              arrow_back
            </span>
            {t('page.backToDiscovery')}
          </Link>

          <button
            type="button"
            onClick={onShare}
            className="flex items-center gap-2 border border-outline-variant text-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-container-low transition-colors"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              share
            </span>
            {t('page.share')}
          </button>

          <EndorsementButton count={likesCount} isEndorsed={false} />
        </>
      )}
    </div>
  );
};
