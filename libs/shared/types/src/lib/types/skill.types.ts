import { SkillCategory } from '../enums/skill.enum';
import { IBaseEntity } from './base.types';

export interface ISkill extends IBaseEntity {
  profileId: string;
  name: string;
  category: SkillCategory;
  endorsementCount: number;
  displayOrder: number;
}

export interface ICreateSkillDto {
  name: string;
  category?: SkillCategory;
}

export type IUpdateSkillDto = Partial<ICreateSkillDto>;

// Backwards-compatible aliases
export type CreateSkillDto = ICreateSkillDto;
export type UpdateSkillDto = IUpdateSkillDto;
