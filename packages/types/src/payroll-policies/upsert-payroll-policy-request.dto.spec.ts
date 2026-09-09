import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpsertPayrollPolicyRequestDto } from './upsert-payroll-policy-request.dto';

/**
 * TDD §8.1 revision note (2026-09-09, product-owner) — `gracePeriodMinutes` must be bounded by
 * `Math.floor(roundingIncrementMinutes / 2)`, or the NEAREST-rounding grace conditions in
 * `applyRounding()` overlap and silently produce the wrong boundary. `applyRounding()` itself is
 * confirmed correct and is not touched here; this suite covers only the DTO-level guard that
 * keeps out-of-domain policies from ever reaching it.
 */
function buildDto(overrides: Partial<UpsertPayrollPolicyRequestDto> = {}): UpsertPayrollPolicyRequestDto {
  const dto = new UpsertPayrollPolicyRequestDto();
  dto.roundingIncrementMinutes = 15;
  dto.roundingDirection = 'NEAREST';
  dto.gracePeriodMinutes = 7;
  dto.autoDeductBreakMinutes = 30;
  dto.autoDeductBreakThresholdMinutes = 360;
  Object.assign(dto, overrides);
  return dto;
}

describe('UpsertPayrollPolicyRequestDto — gracePeriodMinutes bound', () => {
  it('accepts gracePeriodMinutes === Math.floor(roundingIncrementMinutes / 2) (increment=15 -> grace=7)', async () => {
    const dto = buildDto({ roundingIncrementMinutes: 15, gracePeriodMinutes: 7 });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it('rejects gracePeriodMinutes === Math.floor(roundingIncrementMinutes / 2) + 1 (increment=15 -> grace=8)', async () => {
    const dto = buildDto({ roundingIncrementMinutes: 15, gracePeriodMinutes: 8 });

    const errors = await validate(dto);

    const gracePeriodError = errors.find((error) => error.property === 'gracePeriodMinutes');
    expect(gracePeriodError).toBeDefined();
    expect(Object.values(gracePeriodError!.constraints ?? {})).toEqual(
      expect.arrayContaining([
        expect.stringContaining('gracePeriodMinutes must be less than or equal to Math.floor(roundingIncrementMinutes / 2)'),
      ]),
    );
  });
});
