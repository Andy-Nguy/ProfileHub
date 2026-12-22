import React from 'react';
import { useTranslation } from 'react-i18next';

export interface EndorsementButtonProps {
  count?: number;
  isEndorsed?: boolean;
  onClick?: () => void;
  className?: string;
}

export const EndorsementButton: React.FC<EndorsementButtonProps> = ({
  count = 0,
  isEndorsed = false,
  onClick,
  className = '',
}) => {
  const { t } = useTranslation('profile');
  const isDisabled = !onClick;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      title={isDisabled ? t('page.endorseComingSoon') : undefined}
      aria-label={count > 0 ? `${count} ${t('page.endorsements')}` : t('page.endorse')}
      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full font-label-lg text-label-lg transition-all duration-300 relative overflow-hidden group
      ${
        isEndorsed
          ? 'bg-primary-container text-on-primary-container hover:bg-primary-fixed'
          : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
      } ${isDisabled ? 'cursor-default opacity-80 hover:bg-surface-container' : ''} ${className}`}
    >
      <span
        className="material-symbols-outlined text-sm"
        style={{ fontVariationSettings: isEndorsed ? "'FILL' 1" : "'FILL' 0" }}
      >
        verified
      </span>
      <span>{count > 0 ? count : t('page.endorse')}</span>
      {!isDisabled && (
        <span className="absolute inset-0 bg-on-surface opacity-0 group-active:opacity-10 transition-opacity" />
      )}
    </button>
  );
};
