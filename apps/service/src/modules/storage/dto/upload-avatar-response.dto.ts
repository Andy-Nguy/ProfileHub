import { ApiProperty } from '@nestjs/swagger';
import { IUploadAvatarResponse } from '@profilehub/types';

export class UploadAvatarResponseDto implements IUploadAvatarResponse {
  @ApiProperty({
    description: 'Public URL of the uploaded avatar image',
    example:
      'https://xyz.supabase.co/storage/v1/object/public/profilehub-assets/avatars/user-id/1715900000000-a1b2c3.webp',
  })
  avatarUrl: string;
}
