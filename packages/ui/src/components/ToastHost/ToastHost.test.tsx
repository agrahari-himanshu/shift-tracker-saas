import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { act } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { ToastHost } from './ToastHost';
import { toastStore } from '../../hooks/useToast/toastStore';

const renderWithTheme = () => render(<ThemeProvider theme={theme}><ToastHost /></ThemeProvider>);

describe('ToastHost', () => {
  beforeEach(() => {
    toastStore.getSnapshot().forEach((t) => toastStore.dismiss(t.id));
  });

  it('renders nothing when there are no toasts', () => {
    renderWithTheme();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders a toast pushed via the store', async () => {
    renderWithTheme();
    act(() => {
      toastStore.show('Draft ready', 'info');
    });
    await waitFor(() => expect(screen.getByText('Draft ready')).toBeInTheDocument());
  });
});
