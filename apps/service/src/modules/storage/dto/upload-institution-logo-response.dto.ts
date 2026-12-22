import { ApiProperty } from '@nestjs/swagger';
import { IUploadInstitutionLogoResponse } from '@profilehub/types';

export class UploadInstitutionLogoResponseDto implements IUploadInstitutionLogoResponse {
  @ApiProperty()
  institutionLogoUrl: string;
}
