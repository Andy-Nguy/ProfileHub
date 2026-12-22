import { Logger, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { CompanyEntity } from '../../entities/company.entity';
import { StorageService } from '../storage/storage.service';
import { CompanyRepository } from './companies.repository';
import { CompaniesService } from './companies.service';
import { CompanyMapper } from './mappers/company.mapper';

describe('CompaniesService', () => {
  let service: CompaniesService;
  let companyRepository: {
    findById: jest.Mock;
    findByName: jest.Mock;
    search: jest.Mock;
    save: jest.Mock;
  };
  let storageService: {
    uploadCompanyLogo: jest.Mock;
    extractStoragePath: jest.Mock;
    deleteBestEffort: jest.Mock;
  };
  let companyMapper: CompanyMapper;
  let errorSpy: jest.SpyInstance;

  const createdAt = new Date('2026-01-15T10:00:00.000Z');
  const makeCompany = (overrides: Partial<CompanyEntity> = {}): CompanyEntity => ({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Acme Corp',
    domain: 'acme.com',
    logoUrl: 'https://xyz.supabase.co/storage/v1/object/public/bucket/logos/acme-com/123.png',
    createdAt,
    ...overrides,
  });

  const expectedDto = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Acme Corp',
    domain: 'acme.com',
    logoUrl: 'https://xyz.supabase.co/storage/v1/object/public/bucket/logos/acme-com/123.png',
    createdAt: '2026-01-15T10:00:00.000Z',
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    companyRepository = {
      findById: jest.fn(),
      findByName: jest.fn(),
      search: jest.fn(),
      save: jest.fn(),
    };

    storageService = {
      uploadCompanyLogo: jest
        .fn()
        .mockResolvedValue(
          'https://xyz.supabase.co/storage/v1/object/public/bucket/logos/acme-com/new-logo.png',
        ),
      extractStoragePath: jest.fn((url: string) => {
        const marker = '/storage/v1/object/public/bucket/';
        const idx = url.indexOf(marker);
        return idx >= 0 ? url.slice(idx + marker.length) : null;
      }),
      deleteBestEffort: jest.fn(),
    };

    companyMapper = new CompanyMapper();

    service = new CompaniesService(
      companyRepository as unknown as CompanyRepository,
      storageService as unknown as StorageService,
      companyMapper,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('search', () => {
    it('returns CompanyResponseDto[] mapped inside service', async () => {
      companyRepository.search.mockResolvedValue([makeCompany()]);

      const result = await service.search('acme');

      expect(companyRepository.search).toHaveBeenCalledWith('acme', 10);
      expect(result).toEqual([expectedDto]);
    });
  });

  describe('getById', () => {
    it('returns CompanyResponseDto mapped inside service', async () => {
      companyRepository.findById.mockResolvedValue(makeCompany());

      const result = await service.getById(expectedDto.id);

      expect(companyRepository.findById).toHaveBeenCalledWith(expectedDto.id);
      expect(result).toEqual(expectedDto);
    });

    it('throws NotFoundException when company does not exist', async () => {
      companyRepository.findById.mockResolvedValue(null);

      await expect(service.getById('missing-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const logoFile = {
      fieldname: 'file',
      originalname: 'logo.png',
      mimetype: 'image/png',
      size: 100,
      buffer: Buffer.from([1, 2, 3]),
    } as Express.Multer.File;

    it('on PG 23505 unique violation, cleans up uploaded orphan logo and returns existing CompanyResponseDto', async () => {
      const existing = makeCompany();
      const pgUniqueError = new QueryFailedError(
        'INSERT INTO companies ...',
        [],
        Object.assign(new Error('duplicate key value'), { code: '23505' }),
      );

      companyRepository.findByName.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
      companyRepository.save.mockRejectedValueOnce(pgUniqueError);

      const result = await service.create({ name: '  Acme Corp ', domain: ' ACME.COM ' }, logoFile);

      expect(storageService.uploadCompanyLogo).toHaveBeenCalledWith('acme.com', logoFile);
      expect(storageService.deleteBestEffort).toHaveBeenCalledWith([
        'logos/acme-com/new-logo.png',
      ]);
      expect(result).toEqual(expectedDto);
    });

    it('on non-23505 DB error, logs error, deletes uploaded orphan logo best-effort, and rethrows original error', async () => {
      const dbError = new Error('Connection terminated');

      companyRepository.findByName.mockResolvedValueOnce(null);
      companyRepository.save.mockRejectedValueOnce(dbError);

      await expect(
        service.create({ name: 'Acme Corp', domain: 'acme.com' }, logoFile),
      ).rejects.toBe(dbError);

      expect(errorSpy).toHaveBeenCalled();
      expect(storageService.deleteBestEffort).toHaveBeenCalledWith([
        'logos/acme-com/new-logo.png',
      ]);
    });
  });
});
