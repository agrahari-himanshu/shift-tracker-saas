import { memo } from 'react';
import { Button } from '@shift-tracker/ui';
import { Display, Grid, Root } from './PinPad.styles';

export interface PinPadProps {
  /** The PIN entered so far — this component holds no PIN state of its own. */
  value: string;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  maxLength?: number;
  disabled?: boolean;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''];

/**
 * Pure numeric keypad (frontend TDD §3.3). Emits digits/backspace/clear via
 * callback props; the entered value, any wrong-PIN shake animation, and
 * clearing-on-submit are all View concerns, not this component's.
 */
export const PinPad = memo(function PinPad({ value, onDigit, onBackspace, onClear, maxLength, disabled }: PinPadProps) {
  const atMax = maxLength != null && value.length >= maxLength;

  return (
    <Root>
      <Display variant="h4" data-testid="pin-pad-display" aria-label="Entered PIN">
        {'•'.repeat(value.length)}
      </Display>
      <Grid>
        {DIGITS.map((digit, index) =>
          digit === '' ? (
            <span key={`spacer-${index}`} />
          ) : (
            <Button
              key={digit}
              variant="outlined"
              disabled={disabled || atMax}
              onClick={() => onDigit(digit)}
            >
              {digit}
            </Button>
          ),
        )}
      </Grid>
      <Grid>
        <Button variant="text" disabled={disabled} onClick={onClear}>
          Clear
        </Button>
        <span />
        <Button variant="text" disabled={disabled} onClick={onBackspace}>
          Backspace
        </Button>
      </Grid>
    </Root>
  );
});
