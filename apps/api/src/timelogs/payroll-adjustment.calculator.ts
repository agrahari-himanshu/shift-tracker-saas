import { RoundingDirection } from '@prisma/client';

/**
 * TDD §8.1 — Payroll Adjustment Engine, automatic computation at clock-out.
 *
 * Pure, stateless function — no Prisma/DB access here. This is the exact, fully-specified
 * formula from TDD §8.1 (product-owner confirmed it as the v1 spec of record, §17's
 * 2026-09-08 revision note — "implement `applyRounding` exactly as specified above, unchanged").
 * Implementing it here is required plumbing for `TimeLog.paidMinutes`/`breakMinutes` to ever be
 * non-null; it is NOT the same as building the `payroll-policies` module (policy CRUD) or the
 * weekly-hour-cap alert's own product surface, both of which remain out of this module's scope
 * beyond what §8.1/§8.2 already fully specify.
 *
 * Order of operations matters:
 *   1. Grace period only biases NEAREST rounding — UP/DOWN are unaffected by it.
 *   2. Explicit break punches (breakStartAt/breakEndAt) always count first.
 *   3. Auto-deduct only fires if there was NO explicit break AND the (rounded) shift exceeds
 *      the threshold — a fallback, never a stacking addition on top of a real break.
 *   4. paidMinutes = max(0, adjustedMinutes - breakMinutes).
 */

export interface MinimalPolicy {
  roundingIncrementMinutes: number;
  roundingDirection: RoundingDirection;
  gracePeriodMinutes: number;
  autoDeductBreakMinutes: number;
  autoDeductBreakThresholdMinutes: number | null;
}

export interface AdjustmentInputs {
  clockInAt: Date;
  clockOutAt: Date;
  breakStartAt: Date | null;
  breakEndAt: Date | null;
  /** null = "no adjustment" (TDD §8.2): raw worked minutes, breakMinutes from explicit punches only. */
  policy: MinimalPolicy | null;
}

export interface AdjustmentResult {
  breakMinutes: number;
  paidMinutes: number;
}

export function computePaidMinutes(input: AdjustmentInputs): AdjustmentResult {
  const rawWorkedMs = input.clockOutAt.getTime() - input.clockInAt.getTime();
  const rawMinutes = Math.floor(rawWorkedMs / 60_000);

  // 1. Rounding (grace period only affects NEAREST — see applyRounding).
  let adjustedMinutes = rawMinutes;
  if (input.policy && input.policy.roundingIncrementMinutes > 0) {
    adjustedMinutes = applyRounding(
      rawMinutes,
      input.policy.roundingIncrementMinutes,
      input.policy.roundingDirection,
      input.policy.gracePeriodMinutes,
    );
  }

  // 2. Explicit break minutes (staff pressed break-start/break-end) always count first.
  let breakMinutes = 0;
  if (input.breakStartAt && input.breakEndAt) {
    breakMinutes = Math.floor((input.breakEndAt.getTime() - input.breakStartAt.getTime()) / 60_000);
  }

  // 3. Auto-deduct: only fires if no explicit break was taken AND the shift exceeds the
  //    threshold — a fallback for staff who forgot to punch a break, never a stacking addition.
  if (
    breakMinutes === 0 &&
    input.policy?.autoDeductBreakThresholdMinutes != null &&
    adjustedMinutes > input.policy.autoDeductBreakThresholdMinutes
  ) {
    breakMinutes = input.policy.autoDeductBreakMinutes;
  }

  const paidMinutes = Math.max(0, adjustedMinutes - breakMinutes);
  return { breakMinutes, paidMinutes };
}

function applyRounding(minutes: number, increment: number, direction: RoundingDirection, graceMinutes: number): number {
  const remainder = minutes % increment;
  if (remainder === 0) return minutes;
  const floor = minutes - remainder;
  const ceil = floor + increment;
  switch (direction) {
    case 'UP':
      return ceil;
    case 'DOWN':
      return floor;
    case 'NEAREST':
    default:
      // Grace period biases toward the closer boundary by treating "within grace of ceil" as
      // ceil, and "within grace of floor" as floor; anything left over falls back to the raw
      // midpoint (TDD §8.1's worked example).
      return remainder >= increment - graceMinutes ? ceil : remainder <= graceMinutes ? floor : remainder < increment / 2 ? floor : ceil;
  }
}
