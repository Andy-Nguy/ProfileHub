import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiRoutePrefixesEnum, EducationApiRoutesEnum } from '@profilehub/types';
import { EducationService } from './education.service';
import { EducationSearchResultDto, SearchEducationDto } from './dto';

@ApiTags('Education')
@ApiBearerAuth()
@Controller(ApiRoutePrefixesEnum.EDUCATION)
export class EducationController {
  constructor(private readonly educationService: EducationService) {}

  @Get(EducationApiRoutesEnum.SEARCH)
  @ApiOperation({ summary: 'Search institutions by name (derived from education entries)' })
  @ApiResponse({ status: 200, type: [EducationSearchResultDto] })
  async search(@Query() query: SearchEducationDto): Promise<EducationSearchResultDto[]> {
    return this.educationService.search(query.q);
  }
}
