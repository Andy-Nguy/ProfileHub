import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  EmploymentType,
  ICreateExperienceDto,
  IExperience,
  isValidDateRange,
} from '@profilehub/types';
import { BaseDialog } from './BaseDialog';
import { FloatingField, FloatingTextarea } from '../../shared/FloatingField';
import { Button } from '../../shared/Button';
import { ConfirmDialog } from '../../shared/ConfirmDialog';
import { OrganizationField, AutocompleteEntity } from '../OrganizationField';
import { toDateInputValue } from '../../../utils/date';

export interface NewCompanyInput {
  name: string;
  domain?: string;
  file?: File;
}

interface ExperienceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  experienceId?: string | null;
  initialData?: IExperience;
  onSubmit: (payload: ICreateExperienceDto, newCompany?: NewCompanyInput) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  isSubmitting: boolean;
}

interface FormErrors {
  title?: string;
  company?: string;
  startDate?: string;
  endDate?: string;
}

export const ExperienceDialog: React.FC<ExperienceDialogProps> = ({
  isOpen,
  onClose,
  experienceId,
  initialData,
  onSubmit,
  onDelete,
  isSubmitting,
}) => {
  const { t } = useTranslation(['profile', 'common']);
  const [formData, setFormData] = useState({
    title: '',
    company: '',
    companyId: null as string | null,
    location: '',
    employmentType: EmploymentType.FULL_TIME,
    startDate: '',
    endDate: '',
    isCurrent: false,
    description: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [selectedCompanyDetails, setSelectedCompanyDetails] = useState<AutocompleteEntity | null>(
    null,
  );
  const [isCreatingNewCompany, setIsCreatingNewCompany] = useState(false);
  const [newCompanyDomain, setNewCompanyDomain] = useState('');
  const [newCompanyLogo, setNewCompanyLogo] = useState<File | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteOpen(false);
      return;
    }

    setErrors({});
    setIsCreatingNewCompany(false);
    setNewCompanyDomain('');
    setNewCompanyLogo(null);

    if (initialData) {
      setFormData({
        title: initialData.title || '',
        company: initialData.company || '',
        companyId: initialData.companyId || null,
        location: initialData.location || '',
        employmentType: initialData.employmentType || EmploymentType.FULL_TIME,
        startDate: toDateInputValue(initialData.startDate),
        endDate: toDateInputValue(initialData.endDate),
        isCurrent: initialData.isCurrent || false,
        description: initialData.description || '',
      });
      setSelectedCompanyDetails(
        initialData.companyDetails
          ? {
              id: initialData.companyDetails.id,
              name: initialData.companyDetails.name,
              subtitle: initialData.companyDetails.domain,
              logoUrl: initialData.companyDetails.logoUrl,
            }
          : null,
      );
    } else {
      setFormData({
        title: '',
        company: '',
        companyId: null,
        location: '',
        employmentType: EmploymentType.FULL_TIME,
        startDate: '',
        endDate: '',
        isCurrent: false,
        description: '',
      });
      setSelectedCompanyDetails(null);
    }
  }, [isOpen, initialData]);

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!formData.title.trim()) {
      nextErrors.title = t('dialogs.experience.errors.titleRequired');
    }
    if (!formData.company.trim()) {
      nextErrors.company = t('dialogs.experience.errors.companyRequired');
    }
    if (!formData.startDate || Number.isNaN(Date.parse(formData.startDate))) {
      nextErrors.startDate = t('dialogs.experience.errors.startDateRequired');
    } else if (
      !isValidDateRange(
        formData.startDate,
        formData.isCurrent ? null : formData.endDate,
        formData.isCurrent,
      )
    ) {
      nextErrors.endDate = t('dialogs.experience.errors.invalidDateRange');
    }
    return nextErrors;
  };

  const handleSave = async () => {
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const trimmedTitle = formData.title.trim();
    const trimmedCompany = formData.company.trim();
    const trimmedLocation = formData.location.trim();
    const trimmedDescription = formData.description.trim();

    const newCompany: NewCompanyInput | undefined =
      isCreatingNewCompany && trimmedCompany && !formData.companyId
        ? {
            name: trimmedCompany,
            domain: newCompanyDomain.trim() || undefined,
            file: newCompanyLogo || undefined,
          }
        : undefined;

    const payload: ICreateExperienceDto = {
      title: trimmedTitle,
      company: trimmedCompany,
      companyId: formData.companyId,
      location: trimmedLocation || null,
      employmentType: formData.employmentType,
      startDate: new Date(formData.startDate).toISOString(),
      endDate:
        !formData.isCurrent && formData.endDate ? new Date(formData.endDate).toISOString() : null,
      isCurrent: formData.isCurrent,
      description: trimmedDescription || null,
    };

    try {
      await onSubmit(payload, newCompany);
      onClose();
    } catch {
      // Error feedback is handled by the mutation hook; keep dialog open.
    }
  };

  const handleConfirmDelete = async () => {
    if (!experienceId || !onDelete) return;
    try {
      await onDelete(experienceId);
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
        title={experienceId ? t('dialogs.experience.editTitle') : t('dialogs.experience.addTitle')}
      >
        <div className="space-y-4">
          <div>
            <FloatingField
              id="exp-title"
              label={t('dialogs.experience.jobTitle')}
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                setErrors((prev) => ({ ...prev, title: undefined }));
              }}
            />
            {errors.title && (
              <p className="text-xs text-error mt-1" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <OrganizationField
              id="exp-company"
              kind="company"
              label={t('dialogs.experience.companyName')}
              entityTypeLabel={t('dialogs.experience.entityCompany')}
              value={formData.company}
              selectedEntity={selectedCompanyDetails}
              onSelectEntity={(entity) => {
                setSelectedCompanyDetails(entity);
                setFormData((prev) => ({
                  ...prev,
                  company: entity.name,
                  companyId: entity.id || null,
                }));
                setErrors((prev) => ({ ...prev, company: undefined }));
                setIsCreatingNewCompany(false);
              }}
              onChangeText={(val) => {
                setFormData((prev) => ({ ...prev, company: val, companyId: null }));
                setSelectedCompanyDetails(null);
                setErrors((prev) => ({ ...prev, company: undefined }));
                if (!val) {
                  setIsCreatingNewCompany(false);
                }
              }}
              isCreatingNew={isCreatingNewCompany}
              onToggleCreatingNew={setIsCreatingNewCompany}
              newLogoFile={newCompanyLogo}
              onChangeNewLogoFile={setNewCompanyLogo}
              extraNewFields={
                <FloatingField
                  id="newCompanyDomain"
                  label={t('dialogs.experience.companyDomain')}
                  value={newCompanyDomain}
                  onChange={(e) => setNewCompanyDomain(e.target.value)}
                />
              }
            />
            {errors.company && (
              <p className="text-xs text-error mt-1" role="alert">
                {errors.company}
              </p>
            )}
          </div>

          <FloatingField
            id="exp-location"
            label={t('dialogs.experience.location')}
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
          />

          <div className="flex gap-4 items-center">
            <label
              htmlFor="exp-employment-type"
              className="text-sm font-medium text-on-surface-variant w-1/3"
            >
              {t('dialogs.experience.employmentType')}
            </label>
            <select
              id="exp-employment-type"
              value={formData.employmentType}
              onChange={(e) =>
                setFormData({ ...formData, employmentType: e.target.value as EmploymentType })
              }
              className="flex-1 bg-transparent border border-outline rounded-lg p-3 text-on-surface focus:border-primary outline-none"
            >
              <option value={EmploymentType.FULL_TIME}>
                {t('dialogs.experience.employmentTypes.fullTime')}
              </option>
              <option value={EmploymentType.PART_TIME}>
                {t('dialogs.experience.employmentTypes.partTime')}
              </option>
              <option value={EmploymentType.CONTRACT}>
                {t('dialogs.experience.employmentTypes.contract')}
              </option>
              <option value={EmploymentType.INTERNSHIP}>
                {t('dialogs.experience.employmentTypes.internship')}
              </option>
              <option value={EmploymentType.FREELANCE}>
                {t('dialogs.experience.employmentTypes.freelance')}
              </option>
              <option value={EmploymentType.VOLUNTEER}>
                {t('dialogs.experience.employmentTypes.volunteer')}
              </option>
            </select>
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label
                htmlFor="exp-start-date"
                className="text-sm font-medium text-on-surface-variant block mb-1"
              >
                {t('dialogs.experience.startDate')}
              </label>
              <input
                id="exp-start-date"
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
                htmlFor="exp-end-date"
                className="text-sm font-medium text-on-surface-variant block mb-1"
              >
                {t('dialogs.experience.endDate')}
              </label>
              <input
                id="exp-end-date"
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
            <span className="text-on-surface text-sm">{t('dialogs.experience.currentRole')}</span>
          </label>

          <FloatingTextarea
            id="exp-description"
            label={t('dialogs.experience.description')}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={4}
          />

          <div className="flex justify-between pt-4 border-t border-outline-variant mt-4">
            {experienceId && onDelete ? (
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
        title={t('dialogs.experience.deleteTitle')}
        description={t('dialogs.experience.confirmDelete')}
        variant="danger"
        isLoading={isSubmitting}
      />
    </>
  );
};
