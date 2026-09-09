import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { EmptyState } from './EmptyState';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('EmptyState', () => {
  it('renders the title', () => {
    renderWithTheme(<EmptyState title="No shifts this week" />);
    expect(screen.getByText('No shifts this week')).toBeInTheDocument();
  });

  it('renders an optional description', () => {
    renderWithTheme(<EmptyState title="No shifts" description="Add one or generate a draft." />);
    expect(screen.getByText('Add one or generate a draft.')).toBeInTheDocument();
  });

  it('renders an optional action', () => {
    renderWithTheme(<EmptyState title="No shifts" action={<button>Add shift</button>} />);
    expect(screen.getByRole('button', { name: 'Add shift' })).toBeInTheDocument();
  });
});
