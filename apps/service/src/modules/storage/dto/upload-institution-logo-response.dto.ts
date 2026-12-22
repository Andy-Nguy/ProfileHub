import { ApiProperty } from '@nestjs/swagger';

export class UploadInstitutionLogoResponseDto {
  @ApiProperty()
  institutionLogoUrl: string;
}
