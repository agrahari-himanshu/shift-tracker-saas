import { memo } from 'react';
import { Typography } from '@mui/material';
import { Root } from './AbandonedShiftBanner.styles';

export interface AbandonedShiftBannerProps {
  /** Count of `TimeLog` rows currently flagged abandoned and not yet corrected. */
  count: number;
}

/**
 * Persistent banner (backend TDD §8.4, frontend TDD §4.2's revision note) for
 * unresolved abandoned shifts — modeled on `VerificationBanner`'s structure,
 * this project's precedent for a persistent (non-auto-dismissing) status
 * surface. Deliberately has no dismiss action: whether to render this at all
 * lives one layer up (the View passes `count` straight from
 * `useTimeTracking().unresolvedAbandonedTimeLogs.length`, which only reaches
 * zero once a manager actually corrects the underlying `TimeLog` rows), so
 * this component never needs to track "did the user hide this" as separate
 * state that could drift from the real unresolved count.
 *
 * No "review"/navigate action yet — there is no dedicated time-log
 * correction route in this app yet (`TimeLogsEditorView`/`TimeLogRow` are a
 * separate, still-unbuilt Phase 5 frontend task). Add one once that route
 * exists rather than wiring a link to nowhere now.
 */
export const AbandonedShiftBanner = memo(function AbandonedShiftBanner({ count }: AbandonedShiftBannerProps) {
  if (count <= 0) return null;

  return (
    <Root>
      <Typography variant="body2">
        {count === 1
          ? '1 shift was auto-flagged as abandoned and still needs a manual correction.'
          : `${count} shifts were auto-flagged as abandoned and still need a manual correction.`}
      </Typography>
    </Root>
  );
});
