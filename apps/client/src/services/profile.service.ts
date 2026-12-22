import {
  ApiRoutePrefixesEnum,
  CreateEducationDto,
  CreateExperienceDto,
  CreateSkillDto,
  CreateSocialLinkDto,
  DiscoveryFeedResponse,
  OnboardingStatusResponse,
  ProfileApiRoutesEnum,
  ProfileResponse,
  StorageApiRoutesEnum,
  SuccessResponse,
  UpdateOnboardingDto,
  UpdateProfileDto,
  UploadAvatarResponse,
} from '@profilehub/types';
import { apiClient } from './api.service';

export type {
  ProfileResponse,
  DiscoveryFeedResponse,
  OnboardingStatusResponse,
  UploadAvatarResponse,
};

const PROFILES_BASE = `/${ApiRoutePrefixesEnum.PROFILES}`;
const STORAGE_BASE = `/${ApiRoutePrefixesEnum.STORAGE}`;

function profileRoute(route: ProfileApiRoutesEnum, params?: Record<string, string>): string {
  let path: string = route;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      path = path.replace(`:${key}`, encodeURIComponent(value));
    }
  }
  return `${PROFILES_BASE}/${path}`;
}

export const profileAPI = {
  updateOnboarding: async (dto: UpdateOnboardingDto): Promise<OnboardingStatusResponse> => {
    const response = await apiClient.patch<OnboardingStatusResponse>(
      profileRoute(ProfileApiRoutesEnum.ONBOARDING),
      dto,
    );
    return response.data;
  },

  getMyProfile: async (): Promise<ProfileResponse> => {
    const response = await apiClient.get<ProfileResponse>(profileRoute(ProfileApiRoutesEnum.MINE));
    return response.data;
  },

  getPublicProfile: async (username: string): Promise<ProfileResponse> => {
    const response = await apiClient.get<ProfileResponse>(
      profileRoute(ProfileApiRoutesEnum.BY_USERNAME, { username }),
    );
    return response.data;
  },

  updateProfile: async (dto: UpdateProfileDto): Promise<ProfileResponse> => {
    const response = await apiClient.patch<ProfileResponse>(
      profileRoute(ProfileApiRoutesEnum.ME),
      dto,
    );
    return response.data;
  },

  uploadAvatar: async (file: File): Promise<UploadAvatarResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post<UploadAvatarResponse>(
      `${STORAGE_BASE}/${StorageApiRoutesEnum.AVATAR}`,
      formData,
    );
    return response.data;
  },

  getDiscoveryFeed: async (
    page = 1,
    limit = 20,
    search?: string,
  ): Promise<DiscoveryFeedResponse> => {
    const query = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...(search ? { search } : {}),
    });
    const response = await apiClient.get<DiscoveryFeedResponse>(
      `${profileRoute(ProfileApiRoutesEnum.DISCOVER)}?${query.toString()}`,
    );
    return response.data;
  },

  addExperience: async (data: CreateExperienceDto): Promise<SuccessResponse> => {
    const response = await apiClient.post<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.EXPERIENCES),
      data,
    );
    return response.data;
  },

  updateExperience: async (id: string, data: CreateExperienceDto): Promise<SuccessResponse> => {
    const response = await apiClient.put<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.EXPERIENCE_BY_ID, { id }),
      data,
    );
    return response.data;
  },

  deleteExperience: async (id: string): Promise<void> => {
    await apiClient.delete<void>(profileRoute(ProfileApiRoutesEnum.EXPERIENCE_BY_ID, { id }));
  },

  addEducation: async (data: CreateEducationDto): Promise<SuccessResponse> => {
    const response = await apiClient.post<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.EDUCATIONS),
      data,
    );
    return response.data;
  },

  updateEducation: async (id: string, data: CreateEducationDto): Promise<SuccessResponse> => {
    const response = await apiClient.put<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.EDUCATION_BY_ID, { id }),
      data,
    );
    return response.data;
  },

  deleteEducation: async (id: string): Promise<void> => {
    await apiClient.delete<void>(profileRoute(ProfileApiRoutesEnum.EDUCATION_BY_ID, { id }));
  },

  addSkill: async (data: CreateSkillDto): Promise<SuccessResponse> => {
    const response = await apiClient.post<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.SKILLS),
      data,
    );
    return response.data;
  },

  updateSkill: async (id: string, data: CreateSkillDto): Promise<SuccessResponse> => {
    const response = await apiClient.put<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.SKILL_BY_ID, { id }),
      data,
    );
    return response.data;
  },

  deleteSkill: async (id: string): Promise<void> => {
    await apiClient.delete<void>(profileRoute(ProfileApiRoutesEnum.SKILL_BY_ID, { id }));
  },

  addSocialLink: async (data: CreateSocialLinkDto): Promise<SuccessResponse> => {
    const response = await apiClient.post<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.SOCIAL_LINKS),
      data,
    );
    return response.data;
  },

  updateSocialLink: async (id: string, data: CreateSocialLinkDto): Promise<SuccessResponse> => {
    const response = await apiClient.put<SuccessResponse>(
      profileRoute(ProfileApiRoutesEnum.SOCIAL_LINK_BY_ID, { id }),
      data,
    );
    return response.data;
  },

  deleteSocialLink: async (id: string): Promise<void> => {
    await apiClient.delete<void>(profileRoute(ProfileApiRoutesEnum.SOCIAL_LINK_BY_ID, { id }));
  },
};
