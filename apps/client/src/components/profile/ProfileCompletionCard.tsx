import React from 'react';
import { useTranslation } from 'react-i18next';

export interface ProfileCompletionCardProps {
  completionPercent: number;
  onCompleteClick: () => void;
}

export const ProfileCompletionCard: React.FC<ProfileCompletionCardProps> = ({
  completionPercent,
  onCompleteClick,
}) => {
  const { t } = useTranslation('profile');

  return (
    <div className="bg-surface-container-low rounded-[16px] p-5 border border-outline-variant">
      <p className="font-label-lg text-label-lg text-on-surface-variant mb-3">
        {t('page.profileCompletion')}{' '}
        <span className="text-primary font-bold">{completionPercent}%</span>
      </p>
      <div className="w-full bg-surface-variant rounded-full h-2 overflow-hidden">
        <div
          className="bg-primary h-2 rounded-full transition-all"
          style={{ width: `${completionPercent}%` }}
        />
      </div>
      <button
        type="button"
        onClick={onCompleteClick}
        className="mt-4 w-full text-center font-label-lg text-label-lg text-primary hover:underline"
      >
        {t('page.completeProfileCta')}
      </button>
    </div>
  );
};
