import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { companiesAPI } from '../services/companies.service';
import { educationAPI } from '../services/education.service';
import { useOrganizationSearch } from './useOrganizationSearch';

vi.mock('../services/companies.service', () => ({
  companiesAPI: {
    searchCompanies: vi.fn(),
  },
}));

vi.mock('../services/education.service', () => ({
  educationAPI: {
    searchEducation: vi.fn(),
  },
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useOrganizationSearch', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('does not query for empty input', () => {
    const { result } = renderHook(() => useOrganizationSearch('company', '   '), {
      wrapper: createWrapper(),
    });

    expect(result.current).toEqual({ results: [], isSearching: false, error: null });
    expect(companiesAPI.searchCompanies).not.toHaveBeenCalled();
  });

  it('maps company search results after debounce', async () => {
    vi.mocked(companiesAPI.searchCompanies).mockResolvedValue([
      {
        id: 'c1',
        name: 'Acme',
        domain: 'acme.com',
        logoUrl: 'https://logo/acme.png',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);

    const { result } = renderHook(() => useOrganizationSearch('company', 'Acme'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.results).toEqual([
        { id: 'c1', name: 'Acme', subtitle: 'acme.com', logoUrl: 'https://logo/acme.png' },
      ]);
    });
    expect(result.current.error).toBeNull();
  });

  it('surfaces search errors cleanly without swallowing them into empty results silently', async () => {
    const boom = new Error('Search service unavailable');
    vi.mocked(educationAPI.searchEducation).mockRejectedValue(boom);

    const { result } = renderHook(() => useOrganizationSearch('institution', 'MIT'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.error).toBe(boom);
    });
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('clears results immediately when query is emptied', async () => {
    vi.mocked(educationAPI.searchEducation).mockResolvedValue([
      { institution: 'MIT', institutionLogoUrl: null },
    ]);

    const { result, rerender } = renderHook(
      ({ q }: { q: string }) => useOrganizationSearch('institution', q),
      { initialProps: { q: 'MIT' }, wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.results).toEqual([{ name: 'MIT', logoUrl: null }]);
    });

    rerender({ q: '' });

    await waitFor(() => {
      expect(result.current).toEqual({ results: [], isSearching: false, error: null });
    });
    act(() => {});
  });
});
