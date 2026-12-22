import { ApiRoutePrefixesEnum, CompaniesApiRoutesEnum, ICompany } from '@profilehub/types';
import { apiClient } from './api.service';

const COMPANIES_BASE = `/${ApiRoutePrefixesEnum.COMPANIES}`;

export const companiesAPI = {
  searchCompanies: async (query: string): Promise<ICompany[]> => {
    if (!query) return [];
    const response = await apiClient.get<ICompany[]>(
      `${COMPANIES_BASE}/${CompaniesApiRoutesEnum.SEARCH}?q=${encodeURIComponent(query)}`,
    );
    return response.data;
  },

  createCompany: async (data: {
    name: string;
    domain?: string;
    file?: File;
  }): Promise<ICompany> => {
    const formData = new FormData();
    formData.append('name', data.name);
    if (data.domain) {
      formData.append('domain', data.domain);
    }
    if (data.file) {
      formData.append('file', data.file);
    }

    const response = await apiClient.post<ICompany>(COMPANIES_BASE, formData);
    return response.data;
  },
};
