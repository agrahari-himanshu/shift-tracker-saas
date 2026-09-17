import { memo } from 'react';
import { BackspaceButton, ClearButton, PinBox, DotsRow, DigitButton, Grid, Root } from './PinPad.styles';

export interface PinPadProps {
  /** The PIN entered so far — this component holds no PIN state of its own. */
  value: string;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  maxLength?: number;
  disabled?: boolean;
  /**
   * Set briefly by the View after a failed identify/punch attempt to flash
   * the PIN dots red and shake them. This component never decides when an
   * error occurred — it only renders the prop (frontend TDD §3.3).
   */
  shake?: boolean;
}

const DIGIT_CELLS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'backspace'] as const;

/**
 * Pure numeric keypad (frontend TDD §3.3). Emits digits/backspace/clear via
 * callback props; the entered value, any wrong-PIN shake animation, and
 * clearing-on-submit are all View concerns, not this component's.
 */
export const PinPad = memo(function PinPad({ value, onDigit, onBackspace, onClear, maxLength, disabled, shake }: PinPadProps) {
  const atMax = maxLength != null && value.length >= maxLength;
  const dotCount = maxLength ?? value.length;

  return (
    <Root>
      <DotsRow $shake={shake} data-testid="pin-pad-dots" aria-label="Entered PIN">
        {Array.from({ length: dotCount }, (_, index) => (
          <PinBox key={index} $filled={index < value.length} $active={index === value.length} $error={shake}>
            {value[index] ?? ''}
          </PinBox>
        ))}
      </DotsRow>
      <Grid>
        {DIGIT_CELLS.map((cell) => {
          if (cell === 'clear') {
            return (
              <ClearButton key="clear" disabled={disabled} onClick={onClear}>
                Clear
              </ClearButton>
            );
          }
          if (cell === 'backspace') {
            return (
              <BackspaceButton key="backspace" aria-label="Backspace" disabled={disabled} onClick={onBackspace}>
                {'⌫'}
              </BackspaceButton>
            );
          }
          return (
            <DigitButton key={cell} disabled={disabled || atMax} onClick={() => onDigit(cell)}>
              {cell}
            </DigitButton>
          );
        })}
      </Grid>
    </Root>
  );
});
