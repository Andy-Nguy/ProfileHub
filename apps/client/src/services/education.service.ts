import {
  ApiRoutePrefixesEnum,
  EducationApiRoutesEnum,
  IEducationSearchResult,
  IUploadInstitutionLogoResponse,
  StorageApiRoutesEnum,
} from '@profilehub/types';
import { apiClient } from './api.service';

const EDUCATION_BASE = `/${ApiRoutePrefixesEnum.EDUCATION}`;
const STORAGE_BASE = `/${ApiRoutePrefixesEnum.STORAGE}`;

export const educationAPI = {
  searchEducation: async (query: string): Promise<IEducationSearchResult[]> => {
    if (!query) return [];
    const response = await apiClient.get<IEducationSearchResult[]>(
      `${EDUCATION_BASE}/${EducationApiRoutesEnum.SEARCH}?q=${encodeURIComponent(query)}`,
    );
    return response.data;
  },

  uploadInstitutionLogo: async (
    institutionName: string,
    file: File,
  ): Promise<IUploadInstitutionLogoResponse> => {
    const uploadForm = new FormData();
    uploadForm.append('file', file);
    const response = await apiClient.post<IUploadInstitutionLogoResponse>(
      `${STORAGE_BASE}/${StorageApiRoutesEnum.INSTITUTION_LOGO}?institutionName=${encodeURIComponent(institutionName)}`,
      uploadForm,
    );
    return response.data;
  },
};
