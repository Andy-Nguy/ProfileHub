import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  EmploymentType,
  SkillCategory,
  SocialPlatform,
  UserRole,
  VisibilityTypeEnum,
} from '@profilehub/types';
import { ProfileEntity, User } from '../../entities';
import { ProfileRepository } from './profile.repository';
import { ProfileService } from './profile.service';

const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
const PROFILE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SKILL_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LINK_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const EXP_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const NOW = new Date('2026-12-22T05:00:00.000Z');

function buildProfile(overrides: Partial<ProfileEntity> = {}): ProfileEntity {
  return {
    id: PROFILE_ID,
    userId: OWNER_ID,
    displayName: 'Andy Nguyen',
    headline: 'Staff Engineer',
    bio: 'Building systems',
    avatarUrl: 'https://cdn.example.com/old-avatar.png',
    coverUrl: null,
    location: 'Ho Chi Minh City',
    industry: 'Software',
    visibility: VisibilityTypeEnum.PUBLIC,
    createdAt: NOW,
    updatedAt: NOW,
    experiences: [
      {
        id: EXP_ID,
        profileId: PROFILE_ID,
        companyId: null,
        title: 'Senior Engineer',
        company: 'Acme Corp',
        companyDetails: null,
        location: 'Remote',
        employmentType: EmploymentType.FULL_TIME,
        startDate: new Date('2023-01-01'),
        endDate: null,
        isCurrent: true,
        description: null,
        displayOrder: 0,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    educations: [],
    skills: [],
    socialLinks: [],
    ...overrides,
  };
}

function buildUserWithProfile(
  profileOverrides: Partial<ProfileEntity> = {},
  userOverrides: Partial<User> = {},
): User {
  const profile = buildProfile(profileOverrides);
  return {
    id: OWNER_ID,
    email: 'andy@example.com',
    username: 'andy',
    passwordHash: 'hidden',
    role: UserRole.USER,
    isActive: true,
    emailVerifiedAt: NOW,
    lastLoginAt: NOW,
    passwordChangedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    profile,
    ...userOverrides,
  };
}

function createPgError(code: string): QueryFailedError {
  const driverError = Object.assign(new Error(`PG error ${code}`), { code });
  return new QueryFailedError('SQL', [], driverError);
}

describe('ProfileService', () => {
  let service: ProfileService;
  let profileRepository: {
    getUserFullProfile: jest.Mock;
    getFullProfileByProfileId: jest.Mock;
    getFullProfileByUsername: jest.Mock;
    findDiscoveryProfiles: jest.Mock;
    findProfileByUserId: jest.Mock;
    upsertProfileFields: jest.Mock;
    existsSkillByNormalizedName: jest.Mock;
    createSkill: jest.Mock;
    updateSkill: jest.Mock;
    deleteSkill: jest.Mock;
    createExperience: jest.Mock;
    updateExperience: jest.Mock;
    deleteExperience: jest.Mock;
    createEducation: jest.Mock;
    updateEducation: jest.Mock;
    deleteEducation: jest.Mock;
    existsSocialLinkByPlatform: jest.Mock;
    createSocialLink: jest.Mock;
    updateSocialLink: jest.Mock;
    deleteSocialLink: jest.Mock;
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);

    profileRepository = {
      getUserFullProfile: jest.fn(),
      getFullProfileByProfileId: jest.fn(),
      getFullProfileByUsername: jest.fn(),
      findDiscoveryProfiles: jest.fn(),
      findProfileByUserId: jest.fn(),
      upsertProfileFields: jest.fn(),
      existsSkillByNormalizedName: jest.fn().mockResolvedValue(false),
      createSkill: jest.fn(),
      updateSkill: jest.fn(),
      deleteSkill: jest.fn(),
      createExperience: jest.fn(),
      updateExperience: jest.fn(),
      deleteExperience: jest.fn(),
      createEducation: jest.fn(),
      updateEducation: jest.fn(),
      deleteEducation: jest.fn(),
      existsSocialLinkByPlatform: jest.fn().mockResolvedValue(false),
      createSocialLink: jest.fn(),
      updateSocialLink: jest.fn(),
      deleteSocialLink: jest.fn(),
    };

    service = new ProfileService(profileRepository as unknown as ProfileRepository);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('visibility enforcement', () => {
    it.each([
      [VisibilityTypeEnum.PRIVATE, undefined],
      [VisibilityTypeEnum.PRIVATE, OTHER_USER_ID],
      [VisibilityTypeEnum.CONNECTIONS_ONLY, undefined],
      [VisibilityTypeEnum.CONNECTIONS_ONLY, OTHER_USER_ID],
    ])(
      '1. getProfileByUsername throws NotFoundException for %s profile when requesterId is %s',
      async (visibility, requesterId) => {
        profileRepository.getFullProfileByUsername.mockResolvedValueOnce(
          buildUserWithProfile({ visibility }),
        );

        await expect(service.getProfileByUsername('andy', requesterId)).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it('2. getProfileByUsername returns ProfileResponseDto for PRIVATE profile when requester is owner', async () => {
      profileRepository.getFullProfileByUsername.mockResolvedValueOnce(
        buildUserWithProfile({ visibility: VisibilityTypeEnum.PRIVATE }),
      );

      const result = await service.getProfileByUsername('andy', OWNER_ID);

      expect(result.id).toBe(PROFILE_ID);
      expect(result.username).toBe('andy');
      expect(result.visibility).toBe(VisibilityTypeEnum.PRIVATE);
      expect(result.experiences).toHaveLength(1);
    });

    it('3a. getProfileByProfileId throws NotFoundException for PRIVATE / CONNECTIONS_ONLY profile when caller is not owner', async () => {
      profileRepository.getFullProfileByProfileId
        .mockResolvedValueOnce(buildUserWithProfile({ visibility: VisibilityTypeEnum.PRIVATE }))
        .mockResolvedValueOnce(
          buildUserWithProfile({ visibility: VisibilityTypeEnum.CONNECTIONS_ONLY }),
        );

      await expect(service.getProfileByProfileId(PROFILE_ID, OTHER_USER_ID)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getProfileByProfileId(PROFILE_ID, OTHER_USER_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('3b. getProfileByProfileId returns ProfileResponseDto for PRIVATE profile when caller is owner', async () => {
      profileRepository.getFullProfileByProfileId.mockResolvedValueOnce(
        buildUserWithProfile({ visibility: VisibilityTypeEnum.PRIVATE }),
      );

      const result = await service.getProfileByProfileId(PROFILE_ID, OWNER_ID);

      expect(result.id).toBe(PROFILE_ID);
      expect(result.username).toBe('andy');
      expect(result.visibility).toBe(VisibilityTypeEnum.PRIVATE);
    });
  });

  describe('upsertProfile', () => {
    it('4. upsertProfile(userId, {}) returns full canonical ProfileResponseDto with username and all 4 CV arrays', async () => {
      const fullUser = buildUserWithProfile();
      profileRepository.upsertProfileFields.mockResolvedValueOnce(fullUser.profile);
      profileRepository.getUserFullProfile.mockResolvedValueOnce(fullUser);

      const result = await service.upsertProfile(OWNER_ID, {});

      expect(profileRepository.upsertProfileFields).toHaveBeenCalledWith(OWNER_ID, {});
      expect(profileRepository.getUserFullProfile).toHaveBeenCalledWith(OWNER_ID);
      expect(result.username).toBe('andy');
      expect(result.experiences).toHaveLength(1);
      expect(result.educations).toEqual([]);
      expect(result.skills).toEqual([]);
      expect(result.socialLinks).toEqual([]);
    });
  });

  describe('duplicate checks & DB errors', () => {
    it('5a. updateSkill throws ConflictException when renaming to an existing skill name (passing excludeId)', async () => {
      profileRepository.findProfileByUserId.mockResolvedValueOnce(buildProfile());
      profileRepository.existsSkillByNormalizedName.mockResolvedValueOnce(true);

      await expect(
        service.updateSkill(OWNER_ID, SKILL_ID, {
          name: 'TypeScript',
          category: SkillCategory.TECHNICAL,
        }),
      ).rejects.toThrow(ConflictException);

      expect(profileRepository.existsSkillByNormalizedName).toHaveBeenCalledWith(
        PROFILE_ID,
        'TypeScript',
        SKILL_ID,
      );
      expect(profileRepository.updateSkill).not.toHaveBeenCalled();
    });

    it('5b. updateSkill allows renaming to same casing / self when excludeId excludes current row', async () => {
      profileRepository.findProfileByUserId.mockResolvedValueOnce(buildProfile());
      profileRepository.existsSkillByNormalizedName.mockResolvedValueOnce(false);
      profileRepository.updateSkill.mockResolvedValueOnce({ id: SKILL_ID });

      const result = await service.updateSkill(OWNER_ID, SKILL_ID, {
        name: 'typeScript',
        category: SkillCategory.TECHNICAL,
      });

      expect(profileRepository.existsSkillByNormalizedName).toHaveBeenCalledWith(
        PROFILE_ID,
        'typeScript',
        SKILL_ID,
      );
      expect(result).toEqual({ success: true });
    });

    it('6. updateSocialLink throws ConflictException when changing platform to one already used (passing excludeId)', async () => {
      profileRepository.findProfileByUserId.mockResolvedValueOnce(buildProfile());
      profileRepository.existsSocialLinkByPlatform.mockResolvedValueOnce(true);

      await expect(
        service.updateSocialLink(OWNER_ID, LINK_ID, {
          platform: SocialPlatform.GITHUB,
          url: 'https://github.com/andy',
        }),
      ).rejects.toThrow(ConflictException);

      expect(profileRepository.existsSocialLinkByPlatform).toHaveBeenCalledWith(
        PROFILE_ID,
        SocialPlatform.GITHUB,
        LINK_ID,
      );
      expect(profileRepository.updateSocialLink).not.toHaveBeenCalled();
    });

    it('6b. maps PG 23505 to ConflictException and PG 23503 to BadRequestException', async () => {
      profileRepository.findProfileByUserId
        .mockResolvedValueOnce(buildProfile())
        .mockResolvedValueOnce(buildProfile());
      profileRepository.createSkill.mockRejectedValueOnce(createPgError('23505'));
      profileRepository.createExperience.mockRejectedValueOnce(createPgError('23503'));

      await expect(
        service.createSkill(OWNER_ID, { name: 'Go', category: SkillCategory.TECHNICAL }),
      ).rejects.toThrow(ConflictException);

      await expect(
        service.createExperience(OWNER_ID, {
          title: 'Engineer',
          company: 'Acme',
          companyId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          startDate: '2024-01-01',
          isCurrent: true,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('experience ownership checks', () => {
    it('7. updateExperience and deleteExperience throw NotFoundException when row belongs to another user', async () => {
      profileRepository.findProfileByUserId
        .mockResolvedValueOnce(buildProfile())
        .mockResolvedValueOnce(buildProfile());
      profileRepository.updateExperience.mockResolvedValueOnce(null);
      profileRepository.deleteExperience.mockResolvedValueOnce(false);

      await expect(
        service.updateExperience(OWNER_ID, EXP_ID, {
          title: 'Engineer',
          company: 'Acme',
          startDate: '2024-01-01',
          isCurrent: true,
        }),
      ).rejects.toThrow(NotFoundException);

      await expect(service.deleteExperience(OWNER_ID, EXP_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateAvatarUrl', () => {
    it('8. returns previousAvatarUrl from before the update', async () => {
      profileRepository.findProfileByUserId.mockResolvedValueOnce(
        buildProfile({ avatarUrl: 'https://cdn.example.com/old-avatar.png' }),
      );
      profileRepository.upsertProfileFields.mockResolvedValueOnce(
        buildProfile({ avatarUrl: 'https://cdn.example.com/new-avatar.png' }),
      );

      const result = await service.updateAvatarUrl(
        OWNER_ID,
        'https://cdn.example.com/new-avatar.png',
      );

      expect(profileRepository.findProfileByUserId).toHaveBeenCalledWith(OWNER_ID);
      expect(profileRepository.upsertProfileFields).toHaveBeenCalledWith(OWNER_ID, {
        avatarUrl: 'https://cdn.example.com/new-avatar.png',
      });
      expect(result).toEqual({
        previousAvatarUrl: 'https://cdn.example.com/old-avatar.png',
      });
    });

    it('8b. returns previousAvatarUrl: null when user has no previous avatar', async () => {
      profileRepository.findProfileByUserId.mockResolvedValueOnce(null);
      profileRepository.upsertProfileFields.mockResolvedValueOnce(
        buildProfile({ avatarUrl: 'https://cdn.example.com/new-avatar.png' }),
      );

      const result = await service.updateAvatarUrl(
        OWNER_ID,
        'https://cdn.example.com/new-avatar.png',
      );

      expect(result).toEqual({ previousAvatarUrl: null });
    });
  });
});
