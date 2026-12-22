import { IBaseEntity } from './base.types';

export interface IEducation extends IBaseEntity {
  profileId: string;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string | Date;
  endDate: string | Date | null;
  isCurrent: boolean;
  institutionLogoUrl: string | null;
  description: string | null;
  displayOrder: number;
}

export interface IEducationSearchResult {
  institution: string;
  institutionLogoUrl: string | null;
}

export interface ICreateEducationDto {
  institution: string;
  degree?: string | null;
  fieldOfStudy?: string | null;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  institutionLogoUrl?: string | null;
  description?: string | null;
}

export type IUpdateEducationDto = Partial<ICreateEducationDto>;

// Backwards-compatible aliases
export type CreateEducationDto = ICreateEducationDto;
export type UpdateEducationDto = IUpdateEducationDto;
