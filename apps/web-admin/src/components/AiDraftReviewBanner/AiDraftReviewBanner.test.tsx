import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AiDraftReviewBanner } from './AiDraftReviewBanner';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('AiDraftReviewBanner', () => {
  it('renders nothing when draftShiftCount is 0', () => {
    const { container } = renderWithTheme(
      <AiDraftReviewBanner draftShiftCount={0} isPublishing={false} onPublish={() => {}} onDiscard={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the draft shift count and calls onPublish/onDiscard', async () => {
    const user = userEvent.setup();
    const handlePublish = vi.fn();
    const handleDiscard = vi.fn();
    renderWithTheme(
      <AiDraftReviewBanner draftShiftCount={5} isPublishing={false} onPublish={handlePublish} onDiscard={handleDiscard} />,
    );
    expect(screen.getByText('5 shift(s) ready to review.')).toBeInTheDocument();
    await user.click(screen.getByText('Publish'));
    expect(handlePublish).toHaveBeenCalled();
    await user.click(screen.getByText('Discard'));
    expect(handleDiscard).toHaveBeenCalled();
  });
});
