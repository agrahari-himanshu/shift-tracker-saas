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
 *   2. Explicit break punches always count first, summed across every closed `Break` row
 *      (TDD §8.1 revision note, 2026-09-24 — "multiple breaks per shift," FDD §3) — an open
 *      break (breakEndAt: null) contributes 0.
 *   3. Auto-deduct only fires if the summed explicit break minutes are 0 AND the (rounded)
 *      shift exceeds the threshold — a fallback, never a stacking addition on top of real breaks.
 *   4. paidMinutes = max(0, adjustedMinutes - breakMinutes).
 *   5. Jurisdiction rules (daily-OT classification, meal-break-timing flag) run last, over the
 *      final paidMinutes/breaks from steps 1-4 — additive/observational only, see below.
 *
 * TDD §8.1/§8.2 revision note (2026-09-24) — jurisdiction-specific overtime/meal-break rules,
 * now in scope (FDD §3/§6). Implemented as step 5, an ordered/composable step that runs AFTER
 * steps 1-4 above:
 *   5. If `policy.jurisdictionRule` is set, `applyJurisdictionRule` COMPUTES a daily-overtime
 *      classification and a meal-break-timing violation flag from the already-final
 *      `paidMinutes`/`breaks` — it never mutates `paidMinutes`/`breakMinutes`. Per this
 *      project's "one real value per record, never hidden" invariant (FDD §1/§6): overtime is
 *      a computed classification (which of the already-paid minutes are OT vs. regular), fine
 *      to compute and expose, never a silent change to the total paid minutes; a missed/short
 *      meal break is a visibility signal for a manager, never a silent alteration of paid time.
 *      This mirrors the existing weekly-hour-cap alert pattern (`timelogs.service.ts`'s
 *      `clockOut` — compute + surface via audit/WS, never mutate) rather than the literal
 *      `paidMinutes = applyJurisdictionRule(...)` reassignment in the TDD's own pseudocode,
 *      which would have collapsed OT into a silent alteration of the one real paid-minutes
 *      value; that reassignment is a documentation gap in the TDD pseudocode, not the intended
 *      behavior — see this task's explicit resolution.
 *   Absent a `jurisdictionRule`, this step is a no-op: `dailyOvertimeMinutes`/`mealBreakViolation`
 *   are omitted from the result entirely, so behavior for existing policies is unchanged.
 */

export interface MealBreakRule {
  /** A meal break is required once worked minutes exceed this threshold. */
  requiredAfterMinutes: number;
  /** The break (or the longest single break) must be at least this many minutes. */
  minimumDurationMinutes: number;
}

export interface JurisdictionRule {
  /** e.g. California-style >8hr/day. null = no daily-OT rule. */
  dailyOvertimeThresholdMinutes: number | null;
  /** null = no meal-break timing rule. */
  mealBreak: MealBreakRule | null;
}

export interface MinimalPolicy {
  roundingIncrementMinutes: number;
  roundingDirection: RoundingDirection;
  gracePeriodMinutes: number;
  autoDeductBreakMinutes: number;
  autoDeductBreakThresholdMinutes: number | null;
  /** TDD §8.1/§8.2 revision note (2026-09-24). null/undefined = no jurisdiction rule configured. */
  jurisdictionRule?: JurisdictionRule | null;
}

/**
 * TDD §8.1 revision note (2026-09-24): replaces the single breakStartAt/breakEndAt pair now
 * that "multiple breaks per shift" is in scope (FDD §3) — see the child `Break` entity in §3's
 * schema. An open break (breakEndAt: null) contributes 0 minutes.
 */
export interface BreakInput {
  breakStartAt: Date;
  breakEndAt: Date | null;
}

export interface AdjustmentInputs {
  clockInAt: Date;
  clockOutAt: Date;
  breaks: BreakInput[];
  /** null = "no adjustment" (TDD §8.2): raw worked minutes, breakMinutes from explicit punches only. */
  policy: MinimalPolicy | null;
}

export interface AdjustmentResult {
  breakMinutes: number;
  paidMinutes: number;
  /** Only present when `policy.jurisdictionRule.dailyOvertimeThresholdMinutes` is set. */
  dailyOvertimeMinutes?: number;
  /** Only present when `policy.jurisdictionRule.mealBreak` is set. */
  mealBreakViolation?: boolean;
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

  // 2. Explicit break minutes (staff pressed break-start/break-end) always count first, summed
  //    across every closed Break row (TDD §8.1 revision note, 2026-09-24 — "multiple breaks per
  //    shift"). An open break (breakEndAt: null) contributes 0, exactly like the old
  //    breakStartAt-without-breakEndAt case did.
  let breakMinutes = 0;
  for (const b of input.breaks) {
    if (b.breakStartAt && b.breakEndAt) {
      breakMinutes += Math.floor((b.breakEndAt.getTime() - b.breakStartAt.getTime()) / 60_000);
    }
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

  // 5. Jurisdiction rules (step 5, see class doc comment) — compute + surface only, never
  //    mutate breakMinutes/paidMinutes. Absent a jurisdictionRule, this is a no-op and both
  //    keys are omitted from the result entirely (kept out of `AdjustmentResult` object
  //    literal below via a conditional spread), so existing callers/tests see no shape change.
  const jurisdictionRule = input.policy?.jurisdictionRule;
  if (!jurisdictionRule) {
    return { breakMinutes, paidMinutes };
  }
  const { dailyOvertimeMinutes, mealBreakViolation } = applyJurisdictionRule(paidMinutes, input.breaks, jurisdictionRule);
  return {
    breakMinutes,
    paidMinutes,
    ...(jurisdictionRule.dailyOvertimeThresholdMinutes != null ? { dailyOvertimeMinutes } : {}),
    ...(jurisdictionRule.mealBreak ? { mealBreakViolation } : {}),
  };
}

/**
 * Step 5 — jurisdiction-specific overtime/meal-break classification. Pure and observational:
 * - `dailyOvertimeMinutes`: the portion of `paidMinutes` that exceeds the daily-OT threshold
 *   (California-style >8hr/day). This is a classification of the already-final `paidMinutes`
 *   total — it never changes that total; `paidMinutes` remains "regular + OT" combined.
 * - `mealBreakViolation`: true if the shift worked past `mealBreak.requiredAfterMinutes` and no
 *   single closed break reached `mealBreak.minimumDurationMinutes` — a visibility flag for a
 *   manager, never an alteration of `breakMinutes`/`paidMinutes`.
 */
function applyJurisdictionRule(
  paidMinutes: number,
  breaks: BreakInput[],
  rule: JurisdictionRule,
): { dailyOvertimeMinutes: number; mealBreakViolation: boolean } {
  const dailyOvertimeMinutes =
    rule.dailyOvertimeThresholdMinutes != null ? Math.max(0, paidMinutes - rule.dailyOvertimeThresholdMinutes) : 0;

  let mealBreakViolation = false;
  if (rule.mealBreak && paidMinutes > rule.mealBreak.requiredAfterMinutes) {
    const longestClosedBreakMinutes = breaks.reduce((max, b) => {
      if (!b.breakStartAt || !b.breakEndAt) return max;
      const minutes = Math.floor((b.breakEndAt.getTime() - b.breakStartAt.getTime()) / 60_000);
      return Math.max(max, minutes);
    }, 0);
    mealBreakViolation = longestClosedBreakMinutes < rule.mealBreak.minimumDurationMinutes;
  }

  return { dailyOvertimeMinutes, mealBreakViolation };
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
