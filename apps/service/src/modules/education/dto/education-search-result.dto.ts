import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IEducationSearchResult } from '@profilehub/types';

export class EducationSearchResultDto implements IEducationSearchResult {
  @ApiProperty()
  institution: string;

  @ApiPropertyOptional({ nullable: true })
  institutionLogoUrl: string | null;
}
