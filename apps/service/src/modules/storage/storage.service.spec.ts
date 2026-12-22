import { BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import { ProfileService } from '../profile/profile.service';
import { StorageService } from './storage.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const BUCKET = 'profilehub-assets';
const UUID_V4_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20,
]);
const RIFF_AVI_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x41, 0x56, 0x49, 0x20, // AVI 
]);

function makeFile(buffer: Buffer, mimetype: string): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'test-image',
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
    destination: '',
    filename: '',
    path: '',
    stream: undefined as unknown as Express.Multer.File['stream'],
  };
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

describe('StorageService', () => {
  let service: StorageService;
  let uploadMock: jest.Mock;
  let getPublicUrlMock: jest.Mock;
  let removeMock: jest.Mock;
  let fromMock: jest.Mock;
  let supabaseClient: SupabaseClient;
  let configService: { getOrThrow: jest.Mock };
  let profileService: { updateAvatarUrl: jest.Mock };
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);

    uploadMock = jest.fn().mockResolvedValue({ error: null });
    getPublicUrlMock = jest.fn((path: string) => ({
      data: {
        publicUrl: `https://xyz.supabase.co/storage/v1/object/public/${BUCKET}/${path}`,
      },
    }));
    removeMock = jest.fn().mockResolvedValue({ data: [], error: null });
    fromMock = jest.fn(() => ({
      upload: uploadMock,
      getPublicUrl: getPublicUrlMock,
      remove: removeMock,
    }));

    supabaseClient = {
      storage: {
        from: fromMock,
      },
    } as unknown as SupabaseClient;

    configService = {
      getOrThrow: jest.fn((key: string) => {
        if (key === 'SUPABASE_STORAGE_BUCKET') return BUCKET;
        throw new Error(`Unexpected config key: ${key}`);
      }),
    };

    profileService = {
      updateAvatarUrl: jest.fn().mockResolvedValue({ previousAvatarUrl: null }),
    };

    service = new StorageService(
      supabaseClient,
      configService as unknown as ConfigService,
      profileService as unknown as ProfileService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('1. slugifyPathSegment strips dots and path separators to prevent traversal', () => {
    const slug = service.slugifyPathSegment('../../avatars/victim');

    expect(slug).toBe('avatars-victim');
    expect(slug).not.toContain('.');
    expect(slug).not.toContain('/');
  });

  it('2. rejects a RIFF/AVI buffer claiming image/webp (missing WEBP at offset 8)', async () => {
    const file = makeFile(RIFF_AVI_BUFFER, 'image/webp');

    await expect(service.uploadAvatar(USER_ID, file)).rejects.toThrow(BadRequestException);
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('3. rejects a valid PNG buffer claiming image/jpeg (MIME-to-magic mismatch)', async () => {
    const file = makeFile(PNG_BUFFER, 'image/jpeg');

    await expect(service.uploadAvatar(USER_ID, file)).rejects.toThrow(BadRequestException);
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it('3b. accepts valid PNG, JPEG, and WebP buffers with matching MIME types', async () => {
    await expect(service.uploadAvatar(USER_ID, makeFile(PNG_BUFFER, 'image/png'))).resolves.toEqual(
      { avatarUrl: expect.stringMatching(/\.png$/) },
    );
    await expect(
      service.uploadAvatar(USER_ID, makeFile(JPEG_BUFFER, 'image/jpeg')),
    ).resolves.toEqual({ avatarUrl: expect.stringMatching(/\.jpg$/) });
    await expect(
      service.uploadAvatar(USER_ID, makeFile(WEBP_BUFFER, 'image/webp')),
    ).resolves.toEqual({ avatarUrl: expect.stringMatching(/\.webp$/) });
  });

  it('4. buildPath uses extension matching MIME type and UUID randomness', () => {
    const pngPath = service.buildPath(USER_ID, 'image/png');
    const jpgPath = service.buildPath(USER_ID, 'image/jpeg');
    const webpPath = service.buildPath(USER_ID, 'image/webp');

    expect(pngPath).toMatch(new RegExp(`^avatars/${USER_ID}/\\d+-${UUID_V4_REGEX.source}\\.png$`, 'i'));
    expect(jpgPath).toMatch(new RegExp(`^avatars/${USER_ID}/\\d+-${UUID_V4_REGEX.source}\\.jpg$`, 'i'));
    expect(webpPath).toMatch(
      new RegExp(`^avatars/${USER_ID}/\\d+-${UUID_V4_REGEX.source}\\.webp$`, 'i'),
    );
  });

  it('5. masks raw Supabase upload error messages behind InternalServerErrorException("File upload failed")', async () => {
    const secretMessage = 'bucket quota exceeded secret-url';
    uploadMock.mockResolvedValue({ error: new Error(secretMessage) });

    await expect(
      service.uploadAvatar(USER_ID, makeFile(PNG_BUFFER, 'image/png')),
    ).rejects.toThrow(new InternalServerErrorException('File upload failed'));

    await expect(
      service.uploadCompanyLogo('acme.com', makeFile(PNG_BUFFER, 'image/png')),
    ).rejects.toThrow(new InternalServerErrorException('File upload failed'));

    await expect(
      service.uploadInstitutionLogo('MIT', makeFile(PNG_BUFFER, 'image/png')),
    ).rejects.toThrow(new InternalServerErrorException('File upload failed'));

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining(secretMessage));
    expect(profileService.updateAvatarUrl).not.toHaveBeenCalled();
  });

  it('6. uploadAvatar calls profileService.updateAvatarUrl and deletes previous avatar best-effort without failing when deletion fails', async () => {
    const previousPath = `avatars/${USER_ID}/1700000000000-old-uuid.png`;
    const previousAvatarUrl = `https://xyz.supabase.co/storage/v1/object/public/${BUCKET}/${previousPath}`;
    profileService.updateAvatarUrl.mockResolvedValueOnce({ previousAvatarUrl });
    removeMock.mockRejectedValueOnce(new Error('storage remove failed'));

    const deleteSpy = jest.spyOn(service, 'deleteBestEffort');
    const result = await service.uploadAvatar(USER_ID, makeFile(WEBP_BUFFER, 'image/webp'));

    expect(result.avatarUrl).toMatch(/\.webp$/);
    expect(profileService.updateAvatarUrl).toHaveBeenCalledWith(USER_ID, result.avatarUrl);
    expect(deleteSpy).toHaveBeenCalledWith([previousPath]);

    await flushMicrotasks();

    expect(removeMock).toHaveBeenCalledWith([previousPath]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(previousPath));
  });

  it('6b. uploadAvatar skips deletion when previous avatar URL is external or from another bucket', async () => {
    profileService.updateAvatarUrl.mockResolvedValueOnce({
      previousAvatarUrl: 'https://lh3.googleusercontent.com/a/external-avatar.png',
    });

    const deleteSpy = jest.spyOn(service, 'deleteBestEffort');
    await service.uploadAvatar(USER_ID, makeFile(WEBP_BUFFER, 'image/webp'));

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(removeMock).not.toHaveBeenCalled();
  });
});
