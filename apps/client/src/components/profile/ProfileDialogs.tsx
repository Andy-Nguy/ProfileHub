import React, { useMemo } from 'react';
import {
  ICreateEducationDto,
  ICreateExperienceDto,
  IEducation,
  IExperience,
} from '@profilehub/types';
import { ProfileResponse } from '../../services/profile.service';
import { ProfileMutations } from '../../hooks/useProfile';
import { useOrganizationMutations } from '../../hooks/useOrganizationSearch';
import { AvatarEditDialog } from './dialogs/AvatarEditDialog';
import { BasicInfoDialog } from './dialogs/BasicInfoDialog';
import { AboutDialog } from './dialogs/AboutDialog';
import { SkillsDialog } from './dialogs/SkillsDialog';
import { ExperienceDialog, NewCompanyInput } from './dialogs/ExperienceDialog';
import { EducationDialog } from './dialogs/EducationDialog';

export interface TimelineDialogState<T> {
  isOpen: boolean;
  id?: string;
  data?: T;
}

export interface ProfileDialogsProps {
  profile: ProfileResponse;
  mutations: ProfileMutations;
  avatarOpen: boolean;
  onCloseAvatar: () => void;
  basicInfoOpen: boolean;
  onCloseBasicInfo: () => void;
  aboutOpen: boolean;
  onCloseAbout: () => void;
  skillsOpen: boolean;
  onCloseSkills: () => void;
  expState: TimelineDialogState<IExperience>;
  onCloseExp: () => void;
  eduState: TimelineDialogState<IEducation>;
  onCloseEdu: () => void;
}

export const ProfileDialogs: React.FC<ProfileDialogsProps> = ({
  profile,
  mutations,
  avatarOpen,
  onCloseAvatar,
  basicInfoOpen,
  onCloseBasicInfo,
  aboutOpen,
  onCloseAbout,
  skillsOpen,
  onCloseSkills,
  expState,
  onCloseExp,
  eduState,
  onCloseEdu,
}) => {
  const orgMutations = useOrganizationMutations();
  const isOrgSubmitting =
    orgMutations.createCompany.isPending || orgMutations.uploadInstitutionLogo.isPending;

  const basicInfoInitial = useMemo(
    () => ({
      displayName: profile.displayName ?? '',
      headline: profile.headline ?? '',
      location: profile.location ?? '',
      bio: profile.bio ?? '',
    }),
    [profile.displayName, profile.headline, profile.location, profile.bio],
  );

  const handleExperienceSubmit = async (
    payload: ICreateExperienceDto,
    newCompany?: NewCompanyInput,
  ) => {
    let companyId = payload.companyId;
    if (newCompany && !companyId) {
      const created = await orgMutations.createCompany.mutateAsync(newCompany);
      companyId = created.id;
    }
    const finalPayload = { ...payload, companyId };
    if (expState.id) {
      await mutations.updateExperience.mutateAsync({ id: expState.id, data: finalPayload });
    } else {
      await mutations.createExperience.mutateAsync(finalPayload);
    }
  };

  const handleEducationSubmit = async (payload: ICreateEducationDto, newLogoFile?: File) => {
    let institutionLogoUrl = payload.institutionLogoUrl;
    if (newLogoFile && payload.institution) {
      const res = await orgMutations.uploadInstitutionLogo.mutateAsync({
        institutionName: payload.institution,
        file: newLogoFile,
      });
      institutionLogoUrl = res.institutionLogoUrl;
    }
    const finalPayload = { ...payload, institutionLogoUrl };
    if (eduState.id) {
      await mutations.updateEducation.mutateAsync({ id: eduState.id, data: finalPayload });
    } else {
      await mutations.createEducation.mutateAsync(finalPayload);
    }
  };

  return (
    <>
      <AvatarEditDialog
        isOpen={avatarOpen}
        onClose={onCloseAvatar}
        currentAvatarUrl={profile.avatarUrl}
        onUpload={async (file) => {
          await mutations.uploadAvatar.mutateAsync(file);
        }}
        isUploading={mutations.uploadAvatar.isPending}
      />
      <BasicInfoDialog
        isOpen={basicInfoOpen}
        onClose={onCloseBasicInfo}
        initialValues={basicInfoInitial}
        onSubmit={async (data) => {
          await mutations.updateBasic.mutateAsync(data);
        }}
        isSubmitting={mutations.updateBasic.isPending}
      />
      <AboutDialog
        isOpen={aboutOpen}
        onClose={onCloseAbout}
        initialBio={profile.bio}
        onSubmit={async (data) => {
          await mutations.updateAbout.mutateAsync(data);
        }}
        isSubmitting={mutations.updateAbout.isPending}
      />
      <SkillsDialog
        isOpen={skillsOpen}
        onClose={onCloseSkills}
        skills={profile.skills}
        onAddSkill={async (data) => {
          await mutations.addSkill.mutateAsync(data);
        }}
        onDeleteSkill={async (id) => {
          await mutations.deleteSkill.mutateAsync(id);
        }}
        isSubmitting={mutations.addSkill.isPending || mutations.deleteSkill.isPending}
      />
      <ExperienceDialog
        isOpen={expState.isOpen}
        onClose={onCloseExp}
        experienceId={expState.id}
        initialData={expState.data}
        onSubmit={handleExperienceSubmit}
        onDelete={async (id) => {
          await mutations.deleteExperience.mutateAsync(id);
        }}
        isSubmitting={
          mutations.createExperience.isPending ||
          mutations.updateExperience.isPending ||
          mutations.deleteExperience.isPending ||
          isOrgSubmitting
        }
      />
      <EducationDialog
        isOpen={eduState.isOpen}
        onClose={onCloseEdu}
        educationId={eduState.id}
        initialData={eduState.data}
        onSubmit={handleEducationSubmit}
        onDelete={async (id) => {
          await mutations.deleteEducation.mutateAsync(id);
        }}
        isSubmitting={
          mutations.createEducation.isPending ||
          mutations.updateEducation.isPending ||
          mutations.deleteEducation.isPending ||
          isOrgSubmitting
        }
      />
    </>
  );
};
