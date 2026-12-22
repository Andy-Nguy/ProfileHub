import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IExperience } from '@profilehub/types';
import i18n from '../../../i18n';
import { ExperienceDialog } from './ExperienceDialog';

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const mockExperience: IExperience = {
  id: 'exp-1',
  profileId: 'prof-1',
  companyId: 'comp-1',
  title: 'Senior Engineer',
  company: 'Acme Corp',
  companyDetails: {
    id: 'comp-1',
    name: 'Acme Corp',
    domain: 'acme.com',
    logoUrl: null,
    createdAt: '2022-01-15T00:00:00.000Z',
  },
  location: 'Remote',
  employmentType: 'full_time' as IExperience['employmentType'],
  startDate: '2022-01-15T00:00:00.000Z',
  endDate: '2024-06-01T00:00:00.000Z',
  isCurrent: false,
  description: 'Built cool things',
  displayOrder: 0,
  createdAt: '2022-01-15T00:00:00.000Z',
  updatedAt: '2024-06-01T00:00:00.000Z',
};

describe('ExperienceDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows inline validation errors when submitting empty title, company, or startDate without calling onSubmit or throwing', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    renderWithQueryClient(
      <ExperienceDialog isOpen onClose={onClose} onSubmit={onSubmit} isSubmitting={false} />,
    );

    const saveBtn = screen.getByRole('button', { name: /save/i });
    expect(() => fireEvent.click(saveBtn)).not.toThrow();

    expect(await screen.findByText(/job title is required/i)).toBeInTheDocument();
    expect(screen.getByText(/company name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/start date is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows inline date range error when endDate is before startDate and !isCurrent', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    renderWithQueryClient(
      <ExperienceDialog isOpen onClose={onClose} onSubmit={onSubmit} isSubmitting={false} />,
    );

    fireEvent.change(screen.getByLabelText(/job title/i), {
      target: { value: 'Software Engineer' },
    });
    fireEvent.change(screen.getByLabelText(/company name/i), {
      target: { value: 'Acme Corp' },
    });
    fireEvent.change(screen.getByLabelText(/start date/i), {
      target: { value: '2024-05-01' },
    });
    fireEvent.change(screen.getByLabelText(/end date/i), {
      target: { value: '2023-01-01' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText(/end date must be on or after start date/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('trims strings and sends endDate: null when isCurrent is true', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    renderWithQueryClient(
      <ExperienceDialog isOpen onClose={onClose} onSubmit={onSubmit} isSubmitting={false} />,
    );

    fireEvent.change(screen.getByLabelText(/job title/i), {
      target: { value: '  Staff Engineer  ' },
    });
    fireEvent.change(screen.getByLabelText(/company name/i), {
      target: { value: '  Google  ' },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: '  HCMC  ' },
    });
    fireEvent.change(screen.getByLabelText(/start date/i), {
      target: { value: '2023-03-01' },
    });
    fireEvent.change(screen.getByLabelText(/end date/i), {
      target: { value: '2024-01-01' },
    });
    fireEvent.click(screen.getByLabelText(/currently work here/i));
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: '  Leading platform team  ' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const [payload] = onSubmit.mock.calls[0];
    expect(payload).toMatchObject({
      title: 'Staff Engineer',
      company: 'Google',
      location: 'HCMC',
      description: 'Leading platform team',
      isCurrent: true,
      startDate: new Date('2023-03-01').toISOString(),
      endDate: null,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens ConfirmDialog instead of window.confirm when clicking Delete, and calls onDelete(id) on confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    renderWithQueryClient(
      <ExperienceDialog
        isOpen
        onClose={onClose}
        experienceId={mockExperience.id}
        initialData={mockExperience}
        onSubmit={onSubmit}
        onDelete={onDelete}
        isSubmitting={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();

    const confirmBtn = await screen.findByRole('button', { name: /^confirm$/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith('exp-1');
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes the dialog when pressing Escape', () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    renderWithQueryClient(
      <ExperienceDialog isOpen onClose={onClose} onSubmit={onSubmit} isSubmitting={false} />,
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
