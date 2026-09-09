import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { RestaurantProvider } from '../../contexts/RestaurantContext';
import { RestaurantManagementView } from './RestaurantManagementView';
import { restaurantService } from '../../services/restaurantService';

vi.mock('../../services/restaurantService', () => ({
  restaurantService: {
    listRestaurants: vi.fn(),
    createRestaurant: vi.fn(),
    updateRestaurant: vi.fn(),
    deleteRestaurant: vi.fn(),
  },
}));

const restaurantList = [
  {
    id: 'r1',
    companyId: 'c1',
    name: 'Main St',
    address: '123 Main St',
    timezone: 'America/New_York',
    deviceAuthRequired: false,
    createdAt: '2026-01-01', updatedAt: '2026-01-01',
  },
  {
    id: 'r2',
    companyId: 'c1',
    name: 'Uptown',
    address: '456 Uptown Ave',
    timezone: 'America/Chicago',
    deviceAuthRequired: true,
    createdAt: '2026-01-02', updatedAt: '2026-01-02',
  },
];

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <RestaurantProvider>
          <RestaurantManagementView />
        </RestaurantProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('RestaurantManagementView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the fetched restaurants in a table', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    renderView();
    expect(await screen.findByText('Main St')).toBeInTheDocument();
    expect(screen.getByText('Uptown')).toBeInTheDocument();
  });

  it('opens a blank form dialog when "Add Restaurant" is clicked', async () => {
    const user = userEvent.setup();
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    renderView();
    await screen.findByText('Main St');

    await user.click(screen.getByRole('button', { name: /add restaurant/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toHaveValue('');
  });

  it("opens a prefilled form dialog when a row's Edit is clicked", async () => {
    const user = userEvent.setup();
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    renderView();
    await screen.findByText('Main St');

    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    await user.click(editButtons[0]);
    await screen.findByRole('dialog');
    expect(screen.getByLabelText(/name/i)).toHaveValue('Main St');
  });

  it('creating a restaurant calls createRestaurant and closes the dialog', async () => {
    const user = userEvent.setup();
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    (restaurantService.createRestaurant as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList[0]);
    renderView();
    await screen.findByText('Main St');

    await user.click(screen.getByRole('button', { name: /add restaurant/i }));
    await screen.findByRole('dialog');
    await user.type(screen.getByLabelText(/name/i), 'Downtown');
    await user.type(screen.getByLabelText(/address/i), '789 Downtown Rd');
    await user.type(screen.getByLabelText(/timezone/i), 'America/Denver');
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() =>
      expect(restaurantService.createRestaurant).toHaveBeenCalledWith({
        name: 'Downtown',
        address: '789 Downtown Rd',
        timezone: 'America/Denver',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deleting a restaurant calls deleteRestaurant', async () => {
    const user = userEvent.setup();
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    (restaurantService.deleteRestaurant as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText('Main St');

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[0]);

    await waitFor(() => expect(restaurantService.deleteRestaurant).toHaveBeenCalledWith('r1'));
  });
});
