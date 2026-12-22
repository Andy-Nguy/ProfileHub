import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SocialPlatform } from '@profilehub/types';
import { ExperienceDto, EducationDto } from './cv-history.dto';
import { SkillDto, SocialLinkDto } from './profile-misc.dto';
import { CreateCompanyDto } from '../../companies/dto/create-company.dto';
import { LoginDto } from '../../auth/dto/login.dto';
import { RegisterDto } from '../../auth/dto/register.dto';
import { VerifyEmailDto } from '../../auth/dto/verify-email.dto';
import { SearchCompaniesDto } from '../../companies/dto/search-companies.dto';
import { SearchEducationDto } from '../../education/dto/search-education.dto';

describe('Backend DTO validation contracts', () => {
  describe('ExperienceDto', () => {
    it('rejects empty or whitespace-only title or company', async () => {
      const dto = plainToInstance(ExperienceDto, {
        title: '   ',
        company: '',
        startDate: '2022-01-01',
        isCurrent: true,
      });

      const errors = await validate(dto);
      const props = errors.map((e) => e.property);

      expect(props).toContain('title');
      expect(props).toContain('company');
    });

    it('rejects title longer than 255 characters', async () => {
      const dto = plainToInstance(ExperienceDto, {
        title: 'a'.repeat(256),
        company: 'Acme Corp',
        startDate: '2022-01-01',
        isCurrent: true,
      });

      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('title');
    });

    it('accepts endDate: null or omitted when isCurrent is true and when isCurrent is false', async () => {
      const payloads = [
        { title: 'Engineer', company: 'Acme', startDate: '2022-01-01', isCurrent: true, endDate: null },
        { title: 'Engineer', company: 'Acme', startDate: '2022-01-01', isCurrent: true },
        { title: 'Engineer', company: 'Acme', startDate: '2022-01-01', isCurrent: false, endDate: null },
        { title: 'Engineer', company: 'Acme', startDate: '2022-01-01', isCurrent: false },
      ];

      for (const payload of payloads) {
        const dto = plainToInstance(ExperienceDto, payload);
        const errors = await validate(dto);
        expect(errors).toEqual([]);
      }
    });
  });

  describe('EducationDto', () => {
    it('rejects invalid institutionLogoUrl and accepts valid HTTPS URL, null, or omitted', async () => {
      const invalidDto = plainToInstance(EducationDto, {
        institution: 'MIT',
        startDate: '2018-09-01',
        isCurrent: false,
        institutionLogoUrl: 'not-a-url',
      });
      const invalidErrors = await validate(invalidDto);
      expect(invalidErrors.map((e) => e.property)).toContain('institutionLogoUrl');

      for (const logoUrl of ['https://example.com/logo.png', null, undefined]) {
        const payload: Record<string, unknown> = {
          institution: 'MIT',
          startDate: '2018-09-01',
          isCurrent: false,
        };
        if (logoUrl !== undefined) {
          payload.institutionLogoUrl = logoUrl;
        }
        const validDto = plainToInstance(EducationDto, payload);
        const errors = await validate(validDto);
        expect(errors).toEqual([]);
      }
    });
  });

  describe('SkillDto', () => {
    it('rejects non-string name without throwing TypeError', async () => {
      const dto = plainToInstance(SkillDto, { name: 123 });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('name');
    });
  });

  describe('CreateCompanyDto', () => {
    it('rejects non-string and whitespace-only name without throwing TypeError', async () => {
      const nonStringDto = plainToInstance(CreateCompanyDto, { name: 123, domain: 456 });
      const nonStringErrors = await validate(nonStringDto);
      expect(nonStringErrors.map((e) => e.property)).toContain('name');
      expect(nonStringErrors.map((e) => e.property)).toContain('domain');

      const whitespaceDto = plainToInstance(CreateCompanyDto, { name: '   ' });
      const whitespaceErrors = await validate(whitespaceDto);
      expect(whitespaceErrors.map((e) => e.property)).toContain('name');
    });
  });

  describe('Search DTOs', () => {
    it('rejects non-string q without throwing TypeError', async () => {
      const companySearch = plainToInstance(SearchCompaniesDto, { q: 123 });
      const companyErrors = await validate(companySearch);
      expect(companyErrors.map((e) => e.property)).toContain('q');

      const eduSearch = plainToInstance(SearchEducationDto, { q: 123 });
      const eduErrors = await validate(eduSearch);
      expect(eduErrors.map((e) => e.property)).toContain('q');
    });
  });

  describe('SocialLinkDto', () => {
    it('rejects unknown platform and accepts valid SocialPlatform values', async () => {
      const invalidDto = plainToInstance(SocialLinkDto, {
        platform: 'myspace',
        url: 'https://myspace.com/user',
      });
      const invalidErrors = await validate(invalidDto);
      expect(invalidErrors.map((e) => e.property)).toContain('platform');

      const validDto = plainToInstance(SocialLinkDto, {
        platform: SocialPlatform.GITHUB,
        url: 'https://github.com/octocat',
      });
      const validErrors = await validate(validDto);
      expect(validErrors).toEqual([]);
    });
  });

  describe('Auth email normalization', () => {
    it('normalizes LoginDto, RegisterDto, and VerifyEmailDto email casing and whitespace', async () => {
      const loginDto = plainToInstance(LoginDto, {
        email: '  User@Example.COM  ',
        password: 'Password1!',
      });
      expect(loginDto.email).toBe('user@example.com');
      expect(await validate(loginDto)).toEqual([]);

      const registerDto = plainToInstance(RegisterDto, {
        email: '  User@Example.COM  ',
        username: 'john_doe',
        password: 'StrongP@ss1',
      });
      expect(registerDto.email).toBe('user@example.com');
      expect(await validate(registerDto)).toEqual([]);

      const verifyDto = plainToInstance(VerifyEmailDto, {
        email: '  User@Example.COM  ',
        code: '123456',
      });
      expect(verifyDto.email).toBe('user@example.com');
      expect(await validate(verifyDto)).toEqual([]);
    });
  });
});
