import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router';
import { theme } from '@shift-tracker/ui';
import { CompanyProvider } from '../../contexts/CompanyContext';
import { CompaniesView } from './CompaniesView';
import { companyAdminService } from '../../services/companyAdminService';

vi.mock('../../services/companyAdminService', () => ({
  companyAdminService: {
    list: vi.fn(),
    suspend: vi.fn(),
    reinstate: vi.fn(),
  },
}));

const companies = [
  { id: 'c1', name: 'Acme', slug: 'acme', status: 'ACTIVE' as const, ownerEmail: 'owner@acme.com', createdAt: '2026-01-01' },
  { id: 'c2', name: 'Beta', slug: 'beta', status: 'SUSPENDED' as const, ownerEmail: 'owner@beta.com', createdAt: '2026-01-02' },
];

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <CompanyProvider>
          <CompaniesView />
        </CompanyProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('CompaniesView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a row per fetched company', async () => {
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    renderView();
    expect(await screen.findByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
  });

  it('suspending a company opens a ConfirmDialog then calls the service on confirm', async () => {
    const user = userEvent.setup();
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    (companyAdminService.suspend as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText('Acme');

    await user.click(screen.getByRole('button', { name: /suspend/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/blocks its owners/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /suspend/i }));
    await waitFor(() => expect(companyAdminService.suspend).toHaveBeenCalledWith('c1'));
  });

  it('reinstating a company calls the service after confirmation', async () => {
    const user = userEvent.setup();
    (companyAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue({ items: companies, total: 2, page: 0, pageSize: 20 });
    (companyAdminService.reinstate as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText('Beta');

    await user.click(screen.getByRole('button', { name: /reinstate/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /reinstate/i }));
    await waitFor(() => expect(companyAdminService.reinstate).toHaveBeenCalledWith('c2'));
  });
});
