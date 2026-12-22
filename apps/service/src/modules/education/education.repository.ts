import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VisibilityTypeEnum } from '@profilehub/types';
import { EducationEntity } from '../../entities/education.entity';
import { escapeLikePattern } from '../../shared/helpers';

/**
 * Queries distinct institution names + logos from the educations table.
 * Education has no dedicated `institutions` table – we derive the catalogue
 * from previously saved education entries that have a non-null logo.
 */
export interface EducationSearchResult {
  institution: string;
  institutionLogoUrl: string | null;
}

@Injectable()
export class EducationRepository {
  constructor(
    @InjectRepository(EducationEntity)
    private readonly educationRepo: Repository<EducationEntity>,
  ) {}

  /**
   * Search distinct institution names that match the query.
   * Only returns entries belonging to public, active, non-deleted user profiles.
   * Prioritises entries that have a logo so the caller can skip re-uploading.
   */
  async search(query: string, limit = 10): Promise<EducationSearchResult[]> {
    const escapedQuery = escapeLikePattern(query);
    // Sub-query: for each institution name, pick the row that has a logo (if any)
    const rows: Array<{ institution: string; institution_logo_url: string | null }> =
      await this.educationRepo
        .createQueryBuilder('edu')
        .innerJoin('profiles', 'p', 'p.id = edu.profile_id')
        .innerJoin('users', 'u', 'u.id = p.user_id')
        .select('DISTINCT ON (LOWER(edu.institution_name)) edu.institution_name', 'institution')
        .addSelect('edu.institution_logo_url', 'institution_logo_url')
        .where("edu.institution_name ILIKE :query ESCAPE '\\'", { query: `%${escapedQuery}%` })
        .andWhere('p.visibility = :visibility', { visibility: VisibilityTypeEnum.PUBLIC })
        .andWhere('u.is_active = true')
        .andWhere('u.deleted_at IS NULL')
        .orderBy('LOWER(edu.institution_name)', 'ASC')
        // Prefer rows with a logo over those without
        .addOrderBy('edu.institution_logo_url', 'DESC', 'NULLS LAST')
        .limit(limit)
        .getRawMany();

    return rows.map((r) => ({
      institution: r.institution,
      institutionLogoUrl: r.institution_logo_url ?? null,
    }));
  }
}
