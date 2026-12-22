import {
  useMutation,
  UseMutationResult,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from '@tanstack/react-query';
import {
  ICreateEducationDto,
  ICreateExperienceDto,
  ICreateSkillDto,
  ISuccessResponse,
  IUpdateProfileDto,
  IUploadAvatarResponse,
} from '@profilehub/types';
import { notifyApiError } from '../services/api.service';
import { profileAPI, ProfileResponse } from '../services/profile.service';

export const profileKeys = {
  all: ['profile'] as const,
  mine: () => ['profile', 'mine'] as const,
  byUsername: (username: string) => ['profile', 'user', username] as const,
};

export function useMyProfile(options?: { enabled?: boolean }): UseQueryResult<ProfileResponse> {
  return useQuery({
    queryKey: profileKeys.mine(),
    queryFn: () => profileAPI.getMyProfile(),
    enabled: options?.enabled ?? true,
  });
}

export function usePublicProfile(username: string | undefined): UseQueryResult<ProfileResponse> {
  return useQuery({
    queryKey: profileKeys.byUsername(username ?? ''),
    queryFn: () => profileAPI.getPublicProfile(username as string),
    enabled: Boolean(username),
  });
}

export interface ProfileMutations {
  updateBasic: UseMutationResult<ProfileResponse, unknown, IUpdateProfileDto>;
  updateAbout: UseMutationResult<ProfileResponse, unknown, IUpdateProfileDto>;
  addSkill: UseMutationResult<ISuccessResponse, unknown, ICreateSkillDto>;
  deleteSkill: UseMutationResult<void, unknown, string>;
  createExperience: UseMutationResult<ISuccessResponse, unknown, ICreateExperienceDto>;
  updateExperience: UseMutationResult<
    ISuccessResponse,
    unknown,
    { id: string; data: ICreateExperienceDto }
  >;
  deleteExperience: UseMutationResult<void, unknown, string>;
  createEducation: UseMutationResult<ISuccessResponse, unknown, ICreateEducationDto>;
  updateEducation: UseMutationResult<
    ISuccessResponse,
    unknown,
    { id: string; data: ICreateEducationDto }
  >;
  deleteEducation: UseMutationResult<void, unknown, string>;
  uploadAvatar: UseMutationResult<IUploadAvatarResponse, unknown, File>;
  isSubmitting: boolean;
}

export function useProfileMutations(): ProfileMutations {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: profileKeys.all });
  };

  const handleError = (err: unknown) => {
    notifyApiError(err);
  };

  const updateBasic = useMutation<ProfileResponse, unknown, IUpdateProfileDto>({
    mutationFn: (dto) => profileAPI.updateProfile(dto),
    onSuccess: invalidate,
    onError: handleError,
  });

  const updateAbout = useMutation<ProfileResponse, unknown, IUpdateProfileDto>({
    mutationFn: (dto) => profileAPI.updateProfile(dto),
    onSuccess: invalidate,
    onError: handleError,
  });

  const addSkill = useMutation<ISuccessResponse, unknown, ICreateSkillDto>({
    mutationFn: (dto) => profileAPI.addSkill(dto),
    onSuccess: invalidate,
    onError: handleError,
  });

  const deleteSkill = useMutation<void, unknown, string>({
    mutationFn: (id) => profileAPI.deleteSkill(id),
    onSuccess: invalidate,
    onError: handleError,
  });

  const createExperience = useMutation<ISuccessResponse, unknown, ICreateExperienceDto>({
    mutationFn: (dto) => profileAPI.addExperience(dto),
    onSuccess: invalidate,
    onError: handleError,
  });

  const updateExperience = useMutation<
    ISuccessResponse,
    unknown,
    { id: string; data: ICreateExperienceDto }
  >({
    mutationFn: ({ id, data }) => profileAPI.updateExperience(id, data),
    onSuccess: invalidate,
    onError: handleError,
  });

  const deleteExperience = useMutation<void, unknown, string>({
    mutationFn: (id) => profileAPI.deleteExperience(id),
    onSuccess: invalidate,
    onError: handleError,
  });

  const createEducation = useMutation<ISuccessResponse, unknown, ICreateEducationDto>({
    mutationFn: (dto) => profileAPI.addEducation(dto),
    onSuccess: invalidate,
    onError: handleError,
  });

  const updateEducation = useMutation<
    ISuccessResponse,
    unknown,
    { id: string; data: ICreateEducationDto }
  >({
    mutationFn: ({ id, data }) => profileAPI.updateEducation(id, data),
    onSuccess: invalidate,
    onError: handleError,
  });

  const deleteEducation = useMutation<void, unknown, string>({
    mutationFn: (id) => profileAPI.deleteEducation(id),
    onSuccess: invalidate,
    onError: handleError,
  });

  const uploadAvatar = useMutation<IUploadAvatarResponse, unknown, File>({
    mutationFn: (file) => profileAPI.uploadAvatar(file),
    onSuccess: invalidate,
    onError: handleError,
  });

  const isSubmitting =
    updateBasic.isPending ||
    updateAbout.isPending ||
    addSkill.isPending ||
    deleteSkill.isPending ||
    createExperience.isPending ||
    updateExperience.isPending ||
    deleteExperience.isPending ||
    createEducation.isPending ||
    updateEducation.isPending ||
    deleteEducation.isPending ||
    uploadAvatar.isPending;

  return {
    updateBasic,
    updateAbout,
    addSkill,
    deleteSkill,
    createExperience,
    updateExperience,
    deleteExperience,
    createEducation,
    updateEducation,
    deleteEducation,
    uploadAvatar,
    isSubmitting,
  };
}
