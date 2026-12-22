// profile.repository.ts

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '@profilehub/types';
import { User } from '../../entities/user.entity';
import { ProfileEntity, VisibilityTypeEnum } from '../../entities/profile.entity';
import { ExperienceEntity } from '../../entities/experience.entity';
import { EducationEntity } from '../../entities/education.entity';
import { SkillEntity } from '../../entities/skill.entity';
import { SocialLinkEntity } from '../../entities/social-link.entity';
import { escapeLikePattern } from '../../shared/helpers';
import { ExperienceDto, EducationDto, SkillDto, SocialLinkDto, DiscoveryQueryDto } from './dto';

interface FullProfileRawRow {
  u_id: string;
  u_email: string;
  u_username: string;
  u_role: UserRole;
  u_is_active: boolean;
  u_email_verified_at: Date | string | null;
  u_last_login_at: Date | string | null;
  u_created_at: Date | string;
  p_id: string | null;
  p_user_id: string | null;
  p_display_name: string | null;
  p_headline: string | null;
  p_avatar_url: string | null;
  p_cover_url: string | null;
  p_bio: string | null;
  p_location: string | null;
  p_industry: string | null;
  p_visibility: VisibilityTypeEnum | null;
  p_created_at: Date | string | null;
  p_updated_at: Date | string | null;
  social_links: SocialLinkEntity[] | null;
  experiences: ExperienceEntity[] | null;
  educations: EducationEntity[] | null;
  skills: SkillEntity[] | null;
}

type FullProfileWhereClause = 'u.id = $1' | 'p.id = $1' | 'u.username = $1';

const FULL_PROFILE_SELECT_SQL = `
  SELECT
    u.id AS u_id,
    u.email AS u_email,
    u.username AS u_username,
    u.role AS u_role,
    u.is_active AS u_is_active,
    u.email_verified_at AS u_email_verified_at,
    u.last_login_at AS u_last_login_at,
    u.created_at AS u_created_at,
    p.id AS p_id,
    p.user_id AS p_user_id,
    p.display_name AS p_display_name,
    p.headline AS p_headline,
    p.avatar_url AS p_avatar_url,
    p.cover_url AS p_cover_url,
    p.bio AS p_bio,
    p.location AS p_location,
    p.industry AS p_industry,
    p.visibility AS p_visibility,
    p.created_at AS p_created_at,
    p.updated_at AS p_updated_at,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', sl.id,
            'profileId', sl.profile_id,
            'platform', sl.platform,
            'url', sl.url,
            'createdAt', sl.created_at,
            'updatedAt', sl.updated_at
          )
          ORDER BY sl.created_at ASC
        )
        FROM social_links sl
        WHERE sl.profile_id = p.id
      ),
      '[]'::json
    ) AS social_links,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', exp.id,
            'profileId', exp.profile_id,
            'companyId', exp.company_id,
            'title', exp.job_title,
            'company', exp.company_name,
            'location', exp.location,
            'employmentType', exp.employment_type,
            'startDate', exp.start_date,
            'endDate', exp.end_date,
            'isCurrent', exp.is_current,
            'description', exp.description,
            'displayOrder', exp.display_order,
            'createdAt', exp.created_at,
            'updatedAt', exp.updated_at,
            'companyDetails', CASE
              WHEN c.id IS NOT NULL THEN json_build_object(
                'id', c.id,
                'name', c.name,
                'domain', c.domain,
                'logoUrl', c.logo_url
              )
              ELSE NULL
            END
          )
          ORDER BY exp.display_order ASC, exp.created_at ASC
        )
        FROM experiences exp
        LEFT JOIN companies c ON c.id = exp.company_id
        WHERE exp.profile_id = p.id
      ),
      '[]'::json
    ) AS experiences,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', edu.id,
            'profileId', edu.profile_id,
            'institution', edu.institution_name,
            'degree', edu.degree,
            'fieldOfStudy', edu.field_of_study,
            'startDate', edu.start_date,
            'endDate', edu.end_date,
            'isCurrent', edu.is_current,
            'institutionLogoUrl', edu.institution_logo_url,
            'description', edu.description,
            'displayOrder', edu.display_order,
            'createdAt', edu.created_at,
            'updatedAt', edu.updated_at
          )
          ORDER BY edu.display_order ASC, edu.created_at ASC
        )
        FROM educations edu
        WHERE edu.profile_id = p.id
      ),
      '[]'::json
    ) AS educations,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', sk.id,
            'profileId', sk.profile_id,
            'name', sk.name,
            'category', sk.category,
            'endorsementCount', sk.endorsement_count,
            'displayOrder', sk.display_order,
            'createdAt', sk.created_at,
            'updatedAt', sk.updated_at
          )
          ORDER BY sk.display_order ASC, sk.created_at ASC
        )
        FROM skills sk
        WHERE sk.profile_id = p.id
      ),
      '[]'::json
    ) AS skills
  FROM users u
  LEFT JOIN profiles p ON p.user_id = u.id
`;

@Injectable()
export class ProfileRepository {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ProfileEntity)
    private readonly profileRepo: Repository<ProfileEntity>,
    @InjectRepository(SkillEntity)
    private readonly skillRepo: Repository<SkillEntity>,
    @InjectRepository(ExperienceEntity)
    private readonly experienceRepo: Repository<ExperienceEntity>,
    @InjectRepository(EducationEntity)
    private readonly educationRepo: Repository<EducationEntity>,
    @InjectRepository(SocialLinkEntity)
    private readonly socialLinkRepo: Repository<SocialLinkEntity>,
  ) {}

  // ── Private helpers ───────────────────────────────────────────

  private mapFullProfileRow(row: FullProfileRawRow): User {
    const user = new User();
    user.id = row.u_id;
    user.email = row.u_email;
    user.username = row.u_username;
    user.role = row.u_role;
    user.isActive = row.u_is_active;
    user.emailVerifiedAt = row.u_email_verified_at ? new Date(row.u_email_verified_at) : null;
    user.lastLoginAt = row.u_last_login_at ? new Date(row.u_last_login_at) : null;
    user.createdAt = new Date(row.u_created_at);

    if (
      row.p_id !== null &&
      row.p_user_id !== null &&
      row.p_display_name !== null &&
      row.p_visibility !== null
    ) {
      const profile = new ProfileEntity();
      profile.id = row.p_id;
      profile.userId = row.p_user_id;
      profile.displayName = row.p_display_name;
      profile.headline = row.p_headline;
      profile.avatarUrl = row.p_avatar_url;
      profile.coverUrl = row.p_cover_url;
      profile.bio = row.p_bio;
      profile.location = row.p_location;
      profile.industry = row.p_industry;
      profile.visibility = row.p_visibility;
      profile.createdAt = row.p_created_at ? new Date(row.p_created_at) : new Date(0);
      profile.updatedAt = row.p_updated_at ? new Date(row.p_updated_at) : new Date(0);
      profile.socialLinks = row.social_links ?? [];
      profile.experiences = row.experiences ?? [];
      profile.educations = row.educations ?? [];
      profile.skills = row.skills ?? [];
      user.profile = profile;
    }

    return user;
  }

  private async fetchFullProfile(
    whereClause: FullProfileWhereClause,
    param: string,
  ): Promise<User | null> {
    const sql = `${FULL_PROFILE_SELECT_SQL}
  WHERE u.is_active = true
    AND u.deleted_at IS NULL
    AND ${whereClause}
  LIMIT 1`;
    const rows = await this.userRepo.query<FullProfileRawRow[]>(sql, [param]);
    if (!rows || rows.length === 0) {
      return null;
    }
    return this.mapFullProfileRow(rows[0]);
  }

  async getUserFullProfile(userId: string): Promise<User | null> {
    return this.fetchFullProfile('u.id = $1', userId);
  }

  async getFullProfileByProfileId(profileId: string): Promise<User | null> {
    return this.fetchFullProfile('p.id = $1', profileId);
  }

  async getFullProfileByUsername(username: string): Promise<User | null> {
    return this.fetchFullProfile('u.username = $1', username);
  }

  async findDiscoveryProfiles(query: DiscoveryQueryDto): Promise<[ProfileEntity[], number]> {
    const { page = 1, limit = 20, search } = query;
    const qb = this.profileRepo
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.user', 'u', 'u.isActive = true AND u.deletedAt IS NULL')
      .leftJoinAndSelect('p.skills', 'sk')
      .select([
        'p.id',
        'p.displayName',
        'p.headline',
        'p.avatarUrl',
        'p.location',
        'p.industry',
        'p.visibility',
        'p.createdAt',
        'u.id',
        'u.username',
        'sk.id',
        'sk.name',
        'sk.displayOrder',
      ])
      .where('p.visibility = :visibility', {
        visibility: VisibilityTypeEnum.PUBLIC,
      });

    if (search) {
      const escapedSearch = escapeLikePattern(search);
      qb.andWhere(
        "(p.displayName ILIKE :search ESCAPE '\\' OR p.headline ILIKE :search ESCAPE '\\' OR u.username ILIKE :search ESCAPE '\\')",
        { search: `%${escapedSearch}%` },
      );
    }

    return qb
      .orderBy('p.createdAt', 'DESC')
      .addOrderBy('sk.displayOrder', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
  }

  // ── Tìm profile theo userId (nhẹ, không join) ─────────────────

  async findProfileByUserId(userId: string): Promise<ProfileEntity | null> {
    return this.profileRepo
      .createQueryBuilder('p')
      .where('p.userId = :userId', { userId })
      .getOne();
  }

  // ── BASIC PROFILE UPDATE ──────────────────────────────────────────

  async upsertProfileFields(
    userId: string,
    payload: Partial<ProfileEntity>,
  ): Promise<ProfileEntity> {
    let profile = await this.findProfileByUserId(userId);

    if (profile) {
      if (Object.keys(payload).length === 0) {
        return profile;
      }
      await this.profileRepo.update({ userId }, payload);
    } else {
      const user = await this.userRepo.findOne({ where: { id: userId } });
      const displayName = payload.displayName || user?.username || 'New User';
      profile = this.profileRepo.create({
        userId,
        ...payload,
        displayName,
      });
      await this.profileRepo.save(profile);
    }

    return this.findProfileByUserId(userId) as Promise<ProfileEntity>;
  }

  // ── CV SECTION CRUD: SKILL ────────────────────────────────────────

  async existsSkillByNormalizedName(
    profileId: string,
    name: string,
    excludeId?: string,
  ): Promise<boolean> {
    const qb = this.skillRepo
      .createQueryBuilder('s')
      .where('s.profileId = :profileId', { profileId })
      .andWhere('LOWER(s.name) = LOWER(:name)', { name });

    if (excludeId) {
      qb.andWhere('s.id != :excludeId', { excludeId });
    }

    const count = await qb.getCount();
    return count > 0;
  }

  async createSkill(profileId: string, dto: SkillDto): Promise<SkillEntity> {
    return this.skillRepo.save(this.skillRepo.create({ profileId, ...dto }));
  }

  async updateSkill(
    profileId: string,
    skillId: string,
    dto: SkillDto,
  ): Promise<SkillEntity | null> {
    const result = await this.skillRepo.update({ id: skillId, profileId }, dto);
    if (result.affected === 0) return null;
    return this.skillRepo.findOne({ where: { id: skillId, profileId } });
  }

  async deleteSkill(profileId: string, skillId: string): Promise<boolean> {
    const result = await this.skillRepo.delete({ id: skillId, profileId });
    return (result.affected ?? 0) > 0;
  }

  // ── CV SECTION CRUD: EXPERIENCE ───────────────────────────────────

  async createExperience(profileId: string, dto: ExperienceDto): Promise<ExperienceEntity> {
    return this.experienceRepo.save(this.experienceRepo.create({ profileId, ...dto }));
  }

  async updateExperience(
    profileId: string,
    expId: string,
    dto: ExperienceDto,
  ): Promise<ExperienceEntity | null> {
    const result = await this.experienceRepo.update({ id: expId, profileId }, dto);
    if (result.affected === 0) return null;
    return this.experienceRepo.findOne({ where: { id: expId, profileId } });
  }

  async deleteExperience(profileId: string, expId: string): Promise<boolean> {
    const result = await this.experienceRepo.delete({ id: expId, profileId });
    return (result.affected ?? 0) > 0;
  }

  // ── CV SECTION CRUD: EDUCATION ────────────────────────────────────

  async createEducation(profileId: string, dto: EducationDto): Promise<EducationEntity> {
    return this.educationRepo.save(this.educationRepo.create({ profileId, ...dto }));
  }

  async updateEducation(
    profileId: string,
    eduId: string,
    dto: EducationDto,
  ): Promise<EducationEntity | null> {
    const result = await this.educationRepo.update({ id: eduId, profileId }, dto);
    if (result.affected === 0) return null;
    return this.educationRepo.findOne({ where: { id: eduId, profileId } });
  }

  async deleteEducation(profileId: string, eduId: string): Promise<boolean> {
    const result = await this.educationRepo.delete({ id: eduId, profileId });
    return (result.affected ?? 0) > 0;
  }

  // ── CV SECTION CRUD: SOCIAL LINK ──────────────────────────────────

  async existsSocialLinkByPlatform(
    profileId: string,
    platform: SocialLinkDto['platform'],
    excludeId?: string,
  ): Promise<boolean> {
    const qb = this.socialLinkRepo
      .createQueryBuilder('sl')
      .where('sl.profileId = :profileId', { profileId })
      .andWhere('sl.platform = :platform', { platform });

    if (excludeId) {
      qb.andWhere('sl.id != :excludeId', { excludeId });
    }

    const count = await qb.getCount();
    return count > 0;
  }

  async createSocialLink(profileId: string, dto: SocialLinkDto): Promise<SocialLinkEntity> {
    return this.socialLinkRepo.save(this.socialLinkRepo.create({ profileId, ...dto }));
  }

  async updateSocialLink(
    profileId: string,
    linkId: string,
    dto: SocialLinkDto,
  ): Promise<SocialLinkEntity | null> {
    const result = await this.socialLinkRepo.update({ id: linkId, profileId }, dto);
    if (result.affected === 0) return null;
    return this.socialLinkRepo.findOne({ where: { id: linkId, profileId } });
  }

  async deleteSocialLink(profileId: string, linkId: string): Promise<boolean> {
    const result = await this.socialLinkRepo.delete({ id: linkId, profileId });
    return (result.affected ?? 0) > 0;
  }
}
