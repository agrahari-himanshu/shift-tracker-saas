import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';
import { Actions, Root } from './AiDraftReviewBanner.styles';

export interface AiDraftReviewBannerProps {
  draftShiftCount: number;
  isPublishing: boolean;
  onPublish: () => void;
  onDiscard: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — shown when a draft AI batch exists.
 * Purely presentational; publish/discard are callback props.
 */
export const AiDraftReviewBanner = memo(function AiDraftReviewBanner({
  draftShiftCount,
  isPublishing,
  onPublish,
  onDiscard,
}: AiDraftReviewBannerProps) {
  if (draftShiftCount === 0) return null;

  return (
    <Root>
      <Typography variant="body2">{draftShiftCount} shift(s) ready to review.</Typography>
      <Actions>
        <Button variant="text" onClick={onDiscard} disabled={isPublishing}>
          Discard
        </Button>
        <Button variant="contained" isLoading={isPublishing} onClick={onPublish}>
          Publish
        </Button>
      </Actions>
    </Root>
  );
});
