import { memo } from 'react';
import { Button, DatePickerInput } from '@shift-tracker/ui';
import { localDateToUtcEndOfDay, localDateToUtcStartOfDay } from './localDateToUtcInstant';
import { FieldSlot, Root } from './ReportDateRangePicker.styles';

export interface ReportDateRangePickerProps {
  /** IANA timezone the selected local calendar days are interpreted in — the restaurant's, per backend TDD §18.2's timezone contract. */
  timezone: string;
  /** Local calendar date, `YYYY-MM-DD`. Controlled by the caller (View), not this component. */
  startDate: string;
  /** Local calendar date, `YYYY-MM-DD`. Controlled by the caller (View), not this component. */
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  /**
   * Fired only on explicit "Apply" click (TDD §18.2's shared 20 req/60s
   * `throttle:report-export` bucket means this must never fire on every
   * keystroke). Receives already-converted UTC ISO instants — the caller
   * never does the timezone math itself.
   */
  onApply: (range: { startDate: string; endDate: string }) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Pure component (frontend TDD §3/§11) — no context, no fetching. The one
 * place local-day → UTC-instant conversion happens (`localDateToUtcInstant`),
 * done as pure computation inside the "Apply" click handler, not a side
 * effect — the component's only observable effect is calling `onApply`.
 */
export const ReportDateRangePicker = memo(function ReportDateRangePicker({
  timezone,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onApply,
  error,
  disabled = false,
}: ReportDateRangePickerProps) {
  const handleApply = () => {
    onApply({
      startDate: localDateToUtcStartOfDay(startDate, timezone),
      endDate: localDateToUtcEndOfDay(endDate, timezone),
    });
  };

  return (
    <Root>
      <FieldSlot>
        <DatePickerInput
          label="Start date"
          value={startDate}
          onChange={onStartDateChange}
          disabled={disabled}
          name="startDate"
        />
      </FieldSlot>
      <FieldSlot>
        <DatePickerInput
          label="End date"
          value={endDate}
          onChange={onEndDateChange}
          error={error}
          disabled={disabled}
          name="endDate"
        />
      </FieldSlot>
      <Button variant="contained" onClick={handleApply} disabled={disabled || !startDate || !endDate}>
        Apply
      </Button>
    </Root>
  );
});
