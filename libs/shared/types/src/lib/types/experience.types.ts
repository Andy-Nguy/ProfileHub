import { EmploymentType } from '../enums/experience.enum';
import { IBaseEntity } from './base.types';
import { ICompany } from './company.types';

export interface IExperience extends IBaseEntity {
  profileId: string;
  companyId?: string | null;
  title: string;
  company: string;
  companyDetails?: ICompany | null;
  location: string | null;
  employmentType: EmploymentType;
  startDate: string | Date;
  endDate: string | Date | null;
  isCurrent: boolean;
  description: string | null;
  displayOrder: number;
}

export interface ICreateExperienceDto {
  title: string;
  company: string;
  companyId?: string | null;
  location?: string | null;
  employmentType?: EmploymentType;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  description?: string | null;
}

export type IUpdateExperienceDto = Partial<ICreateExperienceDto>;

// Backwards-compatible aliases
export type CreateExperienceDto = ICreateExperienceDto;
export type UpdateExperienceDto = IUpdateExperienceDto;
