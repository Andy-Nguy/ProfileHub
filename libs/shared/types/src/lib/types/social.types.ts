import { SocialPlatform } from '../enums/social.enum';
import { IBaseEntity } from './base.types';

export interface ISocialLink extends IBaseEntity {
  profileId: string;
  platform: string | SocialPlatform;
  url: string;
}

export interface ICreateSocialLinkDto {
  platform: SocialPlatform;
  url: string;
}

export type IUpdateSocialLinkDto = Partial<ICreateSocialLinkDto>;

// Backwards-compatible aliases
export type CreateSocialLinkDto = ICreateSocialLinkDto;
export type UpdateSocialLinkDto = IUpdateSocialLinkDto;
