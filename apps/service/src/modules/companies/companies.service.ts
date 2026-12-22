import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { StorageService } from '../storage/storage.service';
import { CompanyRepository } from './companies.repository';
import { CompanyResponseDto, CreateCompanyDto } from './dto';
import { CompanyMapper } from './mappers/company.mapper';

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

  constructor(
    private readonly companyRepository: CompanyRepository,
    private readonly storageService: StorageService,
    private readonly companyMapper: CompanyMapper,
  ) {}

  async search(query: string): Promise<CompanyResponseDto[]> {
    const companies = await this.companyRepository.search(query, 10);
    return this.companyMapper.toResponseDtos(companies);
  }

  async getById(id: string): Promise<CompanyResponseDto> {
    const company = await this.companyRepository.findById(id);

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return this.companyMapper.toResponseDto(company);
  }

  async create(dto: CreateCompanyDto, file?: Express.Multer.File): Promise<CompanyResponseDto> {
    const name = dto.name.trim();
    const domain = dto.domain?.trim().toLowerCase() || null;

    const existing = await this.companyRepository.findByName(name);
    if (existing) {
      this.logger.debug('Company already exists; skipping logo upload', {
        companyId: existing.id,
        name,
      });
      return this.companyMapper.toResponseDto(existing);
    }

    let logoUrl: string | null = null;
    if (file) {
      logoUrl = await this.storageService.uploadCompanyLogo(domain ?? name, file);
    }

    try {
      const created = await this.companyRepository.save({
        name,
        domain,
        logoUrl,
      });
      return this.companyMapper.toResponseDto(created);
    } catch (error) {
      if (logoUrl) {
        const logoPath = this.storageService.extractStoragePath(logoUrl);
        if (logoPath) {
          this.storageService.deleteBestEffort([logoPath]);
        }
      }

      if (this.isUniqueConstraintViolation(error)) {
        const company = await this.companyRepository.findByName(name);
        if (company) {
          return this.companyMapper.toResponseDto(company);
        }
        throw new ConflictException('Company already exists');
      }

      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`Failed to persist company "${name}": ${message}`, stack);
      throw error;
    }
  }

  private isUniqueConstraintViolation(error: unknown): boolean {
    if (error instanceof QueryFailedError) {
      const code = (error.driverError as { code?: string } | undefined)?.code;
      return code === '23505';
    }
    return false;
  }
}
