import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { IUpdateProfileDto } from '@profilehub/types';
import { BaseDialog } from './BaseDialog';
import { FloatingField, FloatingTextarea } from '../../shared/FloatingField';
import { Button } from '../../shared/Button';

interface BasicInfoDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialValues: {
    displayName: string;
    headline: string;
    location?: string | null;
    bio?: string | null;
  };
  onSubmit: (data: IUpdateProfileDto) => Promise<void>;
  isSubmitting: boolean;
}

interface FormErrors {
  displayName?: string;
  headline?: string;
}

export const BasicInfoDialog: React.FC<BasicInfoDialogProps> = ({
  isOpen,
  onClose,
  initialValues,
  onSubmit,
  isSubmitting,
}) => {
  const { t } = useTranslation(['profile', 'common']);
  const [formData, setFormData] = useState({
    displayName: initialValues.displayName || '',
    headline: initialValues.headline || '',
    location: initialValues.location || '',
    bio: initialValues.bio || '',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (isOpen) {
      setFormData({
        displayName: initialValues.displayName || '',
        headline: initialValues.headline || '',
        location: initialValues.location || '',
        bio: initialValues.bio || '',
      });
      setErrors({});
    }
  }, [isOpen, initialValues]);

  const handleSave = async () => {
    const nextErrors: FormErrors = {};
    const displayName = formData.displayName.trim();
    const headline = formData.headline.trim();

    if (!displayName) {
      nextErrors.displayName = t('dialogs.basicInfo.errors.displayNameRequired');
    }
    if (!headline) {
      nextErrors.headline = t('dialogs.basicInfo.errors.headlineRequired');
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      await onSubmit({
        displayName,
        headline,
        location: formData.location.trim(),
        bio: formData.bio.trim(),
      });
      onClose();
    } catch {
      // Error feedback is handled by the mutation hook; keep dialog open.
    }
  };

  return (
    <BaseDialog isOpen={isOpen} onClose={onClose} title={t('dialogs.basicInfo.title')}>
      <div className="space-y-4">
        <div>
          <FloatingField
            id="displayName"
            label={t('dialogs.basicInfo.displayName')}
            value={formData.displayName}
            onChange={(e) => {
              setFormData({ ...formData, displayName: e.target.value });
              setErrors((prev) => ({ ...prev, displayName: undefined }));
            }}
          />
          {errors.displayName && (
            <p className="text-xs text-error mt-1" role="alert">
              {errors.displayName}
            </p>
          )}
        </div>
        <div>
          <FloatingField
            id="headline"
            label={t('dialogs.basicInfo.headline')}
            value={formData.headline}
            onChange={(e) => {
              setFormData({ ...formData, headline: e.target.value });
              setErrors((prev) => ({ ...prev, headline: undefined }));
            }}
          />
          {errors.headline && (
            <p className="text-xs text-error mt-1" role="alert">
              {errors.headline}
            </p>
          )}
        </div>
        <FloatingField
          id="location"
          label={t('dialogs.basicInfo.location')}
          value={formData.location}
          onChange={(e) => setFormData({ ...formData, location: e.target.value })}
        />
        <FloatingTextarea
          id="bio"
          label={t('dialogs.basicInfo.bio')}
          value={formData.bio}
          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
          rows={4}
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
