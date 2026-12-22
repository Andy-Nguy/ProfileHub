import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ICreateEducationDto, IEducation, isValidDateRange } from '@profilehub/types';
import { BaseDialog } from './BaseDialog';
import { FloatingField, FloatingTextarea } from '../../shared/FloatingField';
import { Button } from '../../shared/Button';
import { ConfirmDialog } from '../../shared/ConfirmDialog';
import { OrganizationField, AutocompleteEntity } from '../OrganizationField';
import { toDateInputValue } from '../../../utils/date';

interface EducationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  educationId?: string | null;
  initialData?: IEducation;
  onSubmit: (payload: ICreateEducationDto, newLogoFile?: File) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  isSubmitting: boolean;
}

interface FormErrors {
  institution?: string;
  startDate?: string;
  endDate?: string;
}

export const EducationDialog: React.FC<EducationDialogProps> = ({
  isOpen,
  onClose,
  educationId,
  initialData,
  onSubmit,
  onDelete,
  isSubmitting,
}) => {
  const { t } = useTranslation(['profile', 'common']);
  const [formData, setFormData] = useState({
    institution: '',
    degree: '',
    fieldOfStudy: '',
    startDate: '',
    endDate: '',
    isCurrent: false,
    description: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [selectedInstitution, setSelectedInstitution] = useState<AutocompleteEntity | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newInstitutionLogo, setNewInstitutionLogo] = useState<File | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteOpen(false);
      return;
    }

    setErrors({});
    setIsCreatingNew(false);
    setNewInstitutionLogo(null);

    if (initialData) {
      setFormData({
        institution: initialData.institution || '',
        degree: initialData.degree || '',
        fieldOfStudy: initialData.fieldOfStudy || '',
        startDate: toDateInputValue(initialData.startDate),
        endDate: toDateInputValue(initialData.endDate),
        isCurrent: initialData.isCurrent || false,
        description: initialData.description || '',
      });
      setSelectedInstitution(
        initialData.institution
          ? {
              name: initialData.institution,
              logoUrl: initialData.institutionLogoUrl,
            }
          : null,
      );
    } else {
      setFormData({
        institution: '',
        degree: '',
        fieldOfStudy: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        description: '',
      });
      setSelectedInstitution(null);
    }
  }, [isOpen, initialData]);

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!formData.institution.trim()) {
      nextErrors.institution = t('dialogs.education.errors.institutionRequired');
    }
    if (!formData.startDate || Number.isNaN(Date.parse(formData.startDate))) {
      nextErrors.startDate = t('dialogs.education.errors.startDateRequired');
    } else if (
      !isValidDateRange(
        formData.startDate,
        formData.isCurrent ? null : formData.endDate,
        formData.isCurrent,
      )
    ) {
      nextErrors.endDate = t('dialogs.education.errors.invalidDateRange');
    }
    return nextErrors;
  };

  const handleSave = async () => {
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const trimmedInstitution = formData.institution.trim();
    const trimmedDegree = formData.degree.trim();
    const trimmedFieldOfStudy = formData.fieldOfStudy.trim();
    const trimmedDescription = formData.description.trim();

    const payload: ICreateEducationDto = {
      institution: trimmedInstitution,
      degree: trimmedDegree || null,
      fieldOfStudy: trimmedFieldOfStudy || null,
      institutionLogoUrl: selectedInstitution?.logoUrl || null,
      startDate: new Date(formData.startDate).toISOString(),
      endDate:
        !formData.isCurrent && formData.endDate ? new Date(formData.endDate).toISOString() : null,
      isCurrent: formData.isCurrent,
      description: trimmedDescription || null,
    };

    const logoToUpload = isCreatingNew && newInstitutionLogo ? newInstitutionLogo : undefined;

    try {
      await onSubmit(payload, logoToUpload);
      onClose();
    } catch {
      // Error feedback is handled by the mutation hook; keep dialog open.
    }
  };

  const handleConfirmDelete = async () => {
    if (!educationId || !onDelete) return;
    try {
      await onDelete(educationId);
      setConfirmDeleteOpen(false);
      onClose();
    } catch {
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <>
      <BaseDialog
        isOpen={isOpen}
        onClose={onClose}
        title={educationId ? t('dialogs.education.editTitle') : t('dialogs.education.addTitle')}
      >
        <div className="space-y-4">
          <div>
            <OrganizationField
              id="edu-institution"
              kind="institution"
              label={t('dialogs.education.institution')}
              entityTypeLabel={t('dialogs.education.entityInstitution')}
              value={formData.institution}
              selectedEntity={selectedInstitution}
              onSelectEntity={(entity) => {
                setSelectedInstitution(entity);
                setFormData((prev) => ({ ...prev, institution: entity.name }));
                setErrors((prev) => ({ ...prev, institution: undefined }));
                setIsCreatingNew(false);
              }}
              onChangeText={(val) => {
                setFormData((prev) => ({ ...prev, institution: val }));
                setSelectedInstitution(null);
                setErrors((prev) => ({ ...prev, institution: undefined }));
                if (!val) {
                  setIsCreatingNew(false);
                }
              }}
              isCreatingNew={isCreatingNew}
              onToggleCreatingNew={setIsCreatingNew}
              newLogoFile={newInstitutionLogo}
              onChangeNewLogoFile={setNewInstitutionLogo}
            />
            {errors.institution && (
              <p className="text-xs text-error mt-1" role="alert">
                {errors.institution}
              </p>
            )}
          </div>

          <FloatingField
            id="edu-degree"
            label={t('dialogs.education.degree')}
            value={formData.degree}
            onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
          />
          <FloatingField
            id="edu-fieldOfStudy"
            label={t('dialogs.education.fieldOfStudy')}
            value={formData.fieldOfStudy}
            onChange={(e) => setFormData({ ...formData, fieldOfStudy: e.target.value })}
          />

          <div className="flex gap-4">
            <div className="flex-1">
              <label
                htmlFor="edu-start-date"
                className="text-sm font-medium text-on-surface-variant block mb-1"
              >
                {t('dialogs.education.startDate')}
              </label>
              <input
                id="edu-start-date"
                type="date"
                value={formData.startDate}
                onChange={(e) => {
                  setFormData({ ...formData, startDate: e.target.value });
                  setErrors((prev) => ({ ...prev, startDate: undefined, endDate: undefined }));
                }}
                className="w-full bg-transparent border border-outline rounded-lg p-3 text-on-surface focus:border-primary outline-none"
              />
              {errors.startDate && (
                <p className="text-xs text-error mt-1" role="alert">
                  {errors.startDate}
                </p>
              )}
            </div>
            <div className="flex-1">
              <label
                htmlFor="edu-end-date"
                className="text-sm font-medium text-on-surface-variant block mb-1"
              >
                {t('dialogs.education.endDate')}
              </label>
              <input
                id="edu-end-date"
                type="date"
                value={formData.endDate}
                onChange={(e) => {
                  setFormData({ ...formData, endDate: e.target.value });
                  setErrors((prev) => ({ ...prev, endDate: undefined }));
                }}
                disabled={formData.isCurrent}
                className="w-full bg-transparent border border-outline rounded-lg p-3 text-on-surface focus:border-primary outline-none disabled:opacity-50"
              />
              {errors.endDate && (
                <p className="text-xs text-error mt-1" role="alert">
                  {errors.endDate}
                </p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={formData.isCurrent}
              onChange={(e) => {
                setFormData({ ...formData, isCurrent: e.target.checked });
                if (e.target.checked) {
                  setErrors((prev) => ({ ...prev, endDate: undefined }));
                }
              }}
              className="w-5 h-5 rounded border-outline text-primary focus:ring-primary"
            />
            <span className="text-on-surface text-sm">{t('dialogs.education.currentStudy')}</span>
          </label>

          <FloatingTextarea
            id="edu-description"
            label={t('dialogs.education.description')}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={4}
          />

          <div className="flex justify-between pt-4 border-t border-outline-variant mt-4">
            {educationId && onDelete ? (
              <Button
                type="button"
                className="text-error border border-error hover:bg-error/10 font-label-lg text-label-lg py-2.5 px-6 rounded-full transition-colors"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={isSubmitting}
              >
                {t('common:delete')}
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-3">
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
        </div>
      </BaseDialog>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('dialogs.education.deleteTitle')}
        description={t('dialogs.education.confirmDelete')}
        variant="danger"
        isLoading={isSubmitting}
      />
    </>
  );
};
