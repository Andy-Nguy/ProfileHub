import React from 'react';
import { useTranslation } from 'react-i18next';
import { BaseDialog } from '../profile/dialogs/BaseDialog';
import { Button } from './Button';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'primary',
  isLoading = false,
}) => {
  const { t } = useTranslation('common');

  const confirmClassName =
    variant === 'danger'
      ? 'bg-error text-on-error font-label-lg text-label-lg py-2.5 px-6 rounded-full hover:opacity-90 transition-opacity'
      : 'bg-primary text-on-primary font-label-lg text-label-lg py-2.5 px-6 rounded-full hover:bg-surface-tint transition-colors';

  return (
    <BaseDialog
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidthClassName="md:max-w-md"
      zIndexClassName="z-[60]"
    >
      <p className="font-body-lg text-body-lg text-on-surface-variant">{description}</p>
      <div className="flex justify-end gap-3 pt-2">
        <Button
          type="button"
          className="border border-outline-variant text-primary font-label-lg text-label-lg py-2.5 px-6 rounded-full hover:bg-surface-container-low transition-colors"
          onClick={onClose}
          disabled={isLoading}
        >
          {cancelLabel ?? t('cancel')}
        </Button>
        <Button
          type="button"
          className={confirmClassName}
          onClick={() => void onConfirm()}
          isLoading={isLoading}
        >
          {confirmLabel ?? t('confirm')}
        </Button>
      </div>
    </BaseDialog>
  );
};
