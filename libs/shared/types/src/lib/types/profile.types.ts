import { VisibilityTypeEnum } from '../enums/profile.enum';
import { IBaseEntity, IPaginatedResponse } from './base.types';
import { ISkill } from './skill.types';
import { IExperience } from './experience.types';
import { IEducation } from './education.types';
import { ISocialLink } from './social.types';

export interface IProfile extends IBaseEntity {
  userId: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  location: string | null;
  industry: string | null;
  visibility: VisibilityTypeEnum;

  // Relations (optional)
  skills?: ISkill[];
  experiences?: IExperience[];
  educations?: IEducation[];
  socialLinks?: ISocialLink[];
}

export interface IProfileResponse extends IProfile {
  username?: string;
  completionPercent: number;
  needsOnboarding: boolean;
  likesCount: number;
  experiences: IExperience[];
  educations: IEducation[];
  skills: ISkill[];
  socialLinks: ISocialLink[];
}

export interface IDiscoveryProfile {
  id: string;
  username: string;
  displayName: string;
  headline: string | null;
  avatarUrl: string | null;
  location: string | null;
  industry: string | null;
  likesCount: number;
  skills: { name: string }[];
}

export interface IDiscoveryQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export interface IOnboardingStatusResponse {
  needsOnboarding: boolean;
  profileCompletion: number;
  profile: Pick<IProfile, 'id' | 'displayName' | 'headline' | 'avatarUrl' | 'visibility'> | null;
}

export interface ICreateProfileDto {
  displayName: string;
  headline?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  location?: string | null;
  industry?: string | null;
  visibility?: VisibilityTypeEnum;
}

export type IUpdateProfileDto = Partial<ICreateProfileDto>;
export type IUpdateOnboardingDto = IUpdateProfileDto;

// Backwards-compatible aliases
export type ProfileResponse = IProfileResponse;
export type DiscoveryFeedResponse = IPaginatedResponse<IDiscoveryProfile>;
export type OnboardingStatusResponse = IOnboardingStatusResponse;
export type CreateProfileDto = ICreateProfileDto;
export type UpdateProfileDto = IUpdateProfileDto;
export type UpdateOnboardingDto = IUpdateOnboardingDto;
