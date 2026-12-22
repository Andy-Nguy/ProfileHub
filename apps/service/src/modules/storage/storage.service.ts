import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { SUPABASE_CLIENT } from './providers/supabase-storage.provider';
import { ProfileService } from '../profile/profile.service';

// ── Allowed MIME types ─────────────────────────────────────────────────────────
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

// ── Strict MIME-to-magic-byte signatures ───────────────────────────────────────
// Every signature entry for the declared MIME type must match at its offset.
const IMAGE_MAGIC: Record<AllowedMimeType, Array<{ offset: number; bytes: number[] }>> = {
  'image/jpeg': [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }],
  'image/png': [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  'image/webp': [
    { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] }, // RIFF
    { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] }, // WEBP
  ],
};

const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket: string;

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    private readonly config: ConfigService,
    private readonly profileService: ProfileService,
  ) {
    this.bucket = this.config.getOrThrow<string>('SUPABASE_STORAGE_BUCKET');
  }

  // ── Public ────────────────────────────────────────────────────────────────────

  async uploadAvatar(userId: string, file: Express.Multer.File): Promise<{ avatarUrl: string }> {
    this.logger.debug(`Initiating avatar upload for user ID: ${userId}, size: ${file?.size} bytes`);
    this.validateFile(file);

    const storagePath = this.buildPath(userId, file.mimetype);
    this.logger.debug(`Generated target storage path: ${storagePath}`);

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true, // overwrite if re-uploading
      });

    if (error) {
      this.logger.error(`Supabase upload failed for path: ${storagePath}. Error: ${error.message}`);
      throw new InternalServerErrorException('File upload failed');
    }

    this.logger.debug(`Supabase upload completed successfully for path: ${storagePath}`);

    const { data: publicUrlData } = this.supabase.storage
      .from(this.bucket)
      .getPublicUrl(storagePath);

    const avatarUrl = publicUrlData.publicUrl;
    this.logger.debug(`Supabase public URL generated: ${avatarUrl}`);

    // Persist avatarUrl in the profiles table via ProfileService
    const { previousAvatarUrl } = await this.profileService.updateAvatarUrl(userId, avatarUrl);
    this.logger.debug(
      `Successfully persisted avatar URL to profile DB record for user ID: ${userId}`,
    );

    if (previousAvatarUrl && previousAvatarUrl !== avatarUrl) {
      const previousPath = this.extractStoragePath(previousAvatarUrl);
      if (previousPath) {
        this.deleteBestEffort([previousPath]);
      }
    }

    return { avatarUrl };
  }

  async uploadCompanyLogo(domain: string, file: Express.Multer.File): Promise<string> {
    this.logger.debug(
      `Initiating company logo upload for domain: ${domain}, size: ${file?.size} bytes`,
    );
    this.validateFile(file);

    const storagePath = this.buildCompanyLogoPath(domain, file);
    this.logger.debug(`Generated company logo target storage path: ${storagePath}`);

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      this.logger.error(
        `Supabase company logo upload failed for path: ${storagePath}. Error: ${error.message}`,
      );
      throw new InternalServerErrorException('File upload failed');
    }

    const { data: publicUrlData } = this.supabase.storage
      .from(this.bucket)
      .getPublicUrl(storagePath);

    this.logger.debug(`Company logo public URL generated: ${publicUrlData.publicUrl}`);
    return publicUrlData.publicUrl;
  }

  async uploadInstitutionLogo(institutionName: string, file: Express.Multer.File): Promise<string> {
    this.logger.debug(
      `Initiating institution logo upload for: ${institutionName}, size: ${file?.size} bytes`,
    );
    this.validateFile(file);

    const storagePath = this.buildInstitutionLogoPath(institutionName, file);
    this.logger.debug(`Generated institution logo target storage path: ${storagePath}`);

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      this.logger.error(
        `Supabase institution logo upload failed for path: ${storagePath}. Error: ${error.message}`,
      );
      throw new InternalServerErrorException('File upload failed');
    }

    const { data: publicUrlData } = this.supabase.storage
      .from(this.bucket)
      .getPublicUrl(storagePath);

    this.logger.debug(`Institution logo public URL generated: ${publicUrlData.publicUrl}`);
    return publicUrlData.publicUrl;
  }

  /**
   * Fire-and-forget cleanup for orphaned storage objects.
   * Uses Promise.allSettled so deletion failures never break the caller.
   */
  deleteBestEffort(paths: string[]): void {
    if (paths.length === 0) {
      return;
    }

    void Promise.allSettled(
      paths.map(async (path) => {
        const { error } = await this.supabase.storage.from(this.bucket).remove([path]);
        if (error) {
          throw error;
        }
      }),
    ).then((results) => {
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const reason =
            result.reason instanceof Error ? result.reason.message : String(result.reason);
          this.logger.warn(`Failed to delete orphaned storage object "${paths[index]}": ${reason}`);
        }
      });
    });
  }

  /**
   * Produces a safe, user-scoped, unique storage path.
   * Pattern: avatars/{userId}/{timestamp}-{uuid}.{ext}
   * No user-controlled input is used in the path.
   */
  buildPath(userId: string, mimeType: string): string {
    const timestamp = Date.now();
    const random = randomUUID();
    const extension = this.getImageExtension(mimeType);
    return `avatars/${userId}/${timestamp}-${random}.${extension}`;
  }

  slugifyPathSegment(value: string): string {
    const normalized = value
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return normalized || 'unknown';
  }

  // ── Private helpers ───────────────────────────────────────────────────────────

  /**
   * Validates file size, MIME type, and magic bytes.
   * Throws BadRequestException on any failure.
   */
  private validateFile(file: Express.Multer.File): void {
    if (!file || !file.buffer) {
      this.logger.debug(`Validation failed: No file or buffer present`);
      throw new BadRequestException('No file uploaded.');
    }

    if (file.size > MAX_SIZE_BYTES) {
      this.logger.debug(
        `Validation failed: File size ${file.size} exceeds max allowed ${MAX_SIZE_BYTES}`,
      );
      throw new BadRequestException(`File too large. Maximum allowed size is 2 MB.`);
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype as AllowedMimeType)) {
      this.logger.debug(`Validation failed: Invalid MIME type: ${file.mimetype}`);
      throw new BadRequestException(`Invalid file type. Allowed types: jpeg, png, webp.`);
    }

    if (!this.hasMagicBytes(file.buffer, file.mimetype as AllowedMimeType)) {
      this.logger.debug(`Validation failed: File headers magic bytes check failed`);
      throw new BadRequestException('File content does not match a valid image. Rejected.');
    }

    this.logger.debug(
      `File validated successfully: MIME type ${file.mimetype}, size: ${file.size}`,
    );
  }

  /**
   * Verifies that the buffer matches all magic byte signatures required
   * for the declared MIME type.
   */
  private hasMagicBytes(buffer: Buffer, mimeType: AllowedMimeType): boolean {
    const signatures = IMAGE_MAGIC[mimeType];
    return signatures.every(({ offset, bytes }) =>
      bytes.every((b, i) => buffer.length > offset + i && buffer[offset + i] === b),
    );
  }

  private buildCompanyLogoPath(domain: string, file: Express.Multer.File): string {
    const timestamp = Date.now();
    const random = randomUUID();
    const safeDomain = this.slugifyPathSegment(domain);
    const extension = this.getImageExtension(file.mimetype);

    return `logos/${safeDomain}/${timestamp}-${random}.${extension}`;
  }

  private buildInstitutionLogoPath(institutionName: string, file: Express.Multer.File): string {
    const timestamp = Date.now();
    const random = randomUUID();
    const safeName = this.slugifyPathSegment(institutionName);
    const extension = this.getImageExtension(file.mimetype);

    return `institution-logos/${safeName}/${timestamp}-${random}.${extension}`;
  }

  private extractStoragePath(publicUrl: string): string | null {
    const marker = `/storage/v1/object/public/${this.bucket}/`;
    let pathname: string;
    try {
      pathname = new URL(publicUrl).pathname;
    } catch {
      return null;
    }

    if (!pathname.startsWith(marker)) {
      return null;
    }

    const rawPath = pathname.slice(marker.length);
    if (!rawPath) {
      return null;
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(rawPath);
    } catch {
      decodedPath = rawPath;
    }

    if (decodedPath.startsWith('/') || decodedPath.includes('..')) {
      return null;
    }

    return decodedPath;
  }

  private getImageExtension(mimeType: string): 'jpg' | 'png' | 'webp' {
    if (mimeType === 'image/png') return 'png';
    if (mimeType === 'image/webp') return 'webp';
    return 'jpg';
  }
}
