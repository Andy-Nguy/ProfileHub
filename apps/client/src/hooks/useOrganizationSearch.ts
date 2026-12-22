import { useQuery } from '@tanstack/react-query';
import { companiesAPI } from '../services/companies.service';
import { educationAPI } from '../services/education.service';
import { useDebounce } from './useDebounce';

export type OrganizationKind = 'company' | 'institution';

export interface OrganizationOption {
  id?: string;
  name: string;
  subtitle?: string | null;
  logoUrl?: string | null;
}

export const organizationKeys = {
  search: (kind: OrganizationKind, query: string) => ['organizations', kind, query] as const,
};

/**
 * Debounced TanStack Query autocomplete for companies and educational institutions.
 * Exposes `error` for quiet inline dropdown feedback instead of firing a toast per keystroke.
 */
export function useOrganizationSearch(
  kind: OrganizationKind,
  query: string,
): { results: OrganizationOption[]; isSearching: boolean; error: unknown } {
  const debouncedQuery = useDebounce(query, 300).trim();

  const searchQuery = useQuery<OrganizationOption[]>({
    queryKey: organizationKeys.search(kind, debouncedQuery),
    queryFn: async () => {
      if (kind === 'company') {
        const companies = await companiesAPI.searchCompanies(debouncedQuery);
        return companies.map((company) => ({
          id: company.id,
          name: company.name,
          subtitle: company.domain,
          logoUrl: company.logoUrl,
        }));
      }

      const institutions = await educationAPI.searchEducation(debouncedQuery);
      return institutions.map((institution) => ({
        name: institution.institution,
        logoUrl: institution.institutionLogoUrl,
      }));
    },
    enabled: debouncedQuery.length > 0,
    staleTime: 60_000,
    retry: 0,
  });

  if (debouncedQuery.length === 0) {
    return { results: [], isSearching: false, error: null };
  }

  return {
    results: searchQuery.data ?? [],
    isSearching: searchQuery.isFetching,
    error: searchQuery.error,
  };
}
