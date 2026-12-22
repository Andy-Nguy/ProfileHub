import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { IUpdateProfileDto } from '@profilehub/types';
import { BaseDialog } from './BaseDialog';
import { FloatingTextarea } from '../../shared/FloatingField';
import { Button } from '../../shared/Button';

interface AboutDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialBio?: string | null;
  onSubmit: (data: IUpdateProfileDto) => Promise<void>;
  isSubmitting: boolean;
}

export const AboutDialog: React.FC<AboutDialogProps> = ({
  isOpen,
  onClose,
  initialBio,
  onSubmit,
  isSubmitting,
}) => {
  const { t } = useTranslation(['profile', 'common']);
  const [bio, setBio] = useState(initialBio || '');

  useEffect(() => {
    if (isOpen) {
      setBio(initialBio || '');
    }
  }, [isOpen, initialBio]);

  const handleSave = async () => {
    try {
      await onSubmit({ bio: bio.trim() });
      onClose();
    } catch {
      // Error feedback is handled by the mutation hook; keep dialog open.
    }
  };

  return (
    <BaseDialog isOpen={isOpen} onClose={onClose} title={t('dialogs.about.title')}>
      <div className="space-y-4">
        <FloatingTextarea
          id="about-bio"
          label={t('dialogs.about.bioLabel')}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={6}
        />
        <div className="flex justify-end gap-3 pt-4">
          <Button
            type="button"
            className="border border-outline-variant text-primary font-label-lg text-label-lg py-2.5 px-6 rounded-full hover:bg-surface-container-low transition-colors"
            onClick={onClose}
            disabled={isSubmitting}
          >
            {t('common:cancel')}
          </Button>
          <Button type="button" onClick={() => void handleSave()} isLoading={isSubmitting}>
            {t('common:save')}
          </Button>
        </div>
      </div>
    </BaseDialog>
  );
};
