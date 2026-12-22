import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ICompany } from '@profilehub/types';

export class CompanyResponseDto implements ICompany {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  domain: string | null;

  @ApiPropertyOptional({ nullable: true })
  logoUrl: string | null;

  @ApiProperty()
  createdAt: string;
}
