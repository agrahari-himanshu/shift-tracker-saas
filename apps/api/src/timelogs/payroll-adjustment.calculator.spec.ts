import { computePaidMinutes, MinimalPolicy } from './payroll-adjustment.calculator';

/**
 * TDD §8.1/§8.2/§17 — unit coverage for the payroll adjustment engine's pure function. §17's
 * 2026-09-08 product-owner revision note locks this formula as the confirmed v1 spec of
 * record ("implement `applyRounding` exactly as specified above, unchanged") — these tests
 * verify the ALREADY-REVIEWED implementation's current behavior against that spec; a failing
 * assertion here is a signal to re-examine the calculator against the TDD, not to weaken the
 * test (per this task's instructions).
 */
describe('computePaidMinutes (TDD §8.1)', () => {
  const baseClockIn = new Date('2026-01-05T09:00:00.000Z');

  function clockOutAfterMinutes(minutes: number): Date {
    return new Date(baseClockIn.getTime() + minutes * 60_000);
  }

  function policy(overrides: Partial<MinimalPolicy> = {}): MinimalPolicy {
    return {
      roundingIncrementMinutes: 0,
      roundingDirection: 'NEAREST',
      gracePeriodMinutes: 0,
      autoDeductBreakMinutes: 0,
      autoDeductBreakThresholdMinutes: null,
      ...overrides,
    };
  }

  describe('policy = null ("no adjustment", §8.2)', () => {
    it('returns raw worked minutes with no break when there is no explicit break', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(125),
        breaks: [],
        policy: null,
      });
      expect(result).toEqual({ breakMinutes: 0, paidMinutes: 125 });
    });

    it('still subtracts an explicit break even with no policy', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(180),
        breaks: [{ breakStartAt: clockOutAfterMinutes(60), breakEndAt: clockOutAfterMinutes(90) }],
        policy: null,
      });
      expect(result).toEqual({ breakMinutes: 30, paidMinutes: 150 });
    });
  });

  describe('rounding direction: UP', () => {
    it('always rounds up to the next increment, ignoring gracePeriodMinutes', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(46), // 15-min increment: remainder 1 -> ceil 60
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'UP', gracePeriodMinutes: 14 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('leaves an exact multiple of the increment unchanged', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(60),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'UP' }),
      });
      expect(result.paidMinutes).toBe(60);
    });
  });

  describe('rounding direction: DOWN', () => {
    it('always rounds down to the previous increment, ignoring gracePeriodMinutes', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(74), // 15-min increment: remainder 14 -> floor 60
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'DOWN', gracePeriodMinutes: 14 }),
      });
      expect(result.paidMinutes).toBe(60);
    });
  });

  describe('rounding direction: NEAREST — grace period only affects this direction', () => {
    it("TDD §8.1's own worked example: minute 58, 15-min increment, 5-min grace snaps UP to 60", () => {
      // remainder = 58 % 15 = 13; 13 >= (15-5)=10 -> snaps to ceil (60), even though 13 is past
      // the raw midpoint (7.5) anyway in this particular example.
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(58),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 5 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('with gracePeriodMinutes=0, falls back to a plain nearest-boundary rounding', () => {
      // remainder = 58 % 15 = 13 -> 13 > 7.5 (raw midpoint) -> ceil (60).
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(58),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 0 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('snaps DOWN when the remainder is below the raw midpoint with no grace', () => {
      // remainder = 46 % 15 = 1 -> 1 < 7.5 -> floor (45).
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(46),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 0 }),
      });
      expect(result.paidMinutes).toBe(45);
    });

    it('grace period can pull a below-midpoint remainder down to the floor boundary', () => {
      // remainder = 46 % 15 = 1 -> 1 <= graceMinutes(5) -> snaps DOWN to floor (45) explicitly
      // via the grace clause (would also land there via plain midpoint, but exercises the
      // "within grace of floor" branch specifically).
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(46),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 5 }),
      });
      expect(result.paidMinutes).toBe(45);
    });

    it('an exact multiple of the increment is never rounded (remainder === 0 short-circuits)', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(90),
        breaks: [],
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 5 }),
      });
      expect(result.paidMinutes).toBe(90);
    });

    describe('grace at the now-DTO-enforced max boundary (increment=15, grace=7 === floor(15/2)) — TDD §8.1 revision note (2026-09-09)', () => {
      // The DTO layer (GracePeriodWithinRoundingIncrementConstraint) now rejects any
      // gracePeriodMinutes > floor(increment / 2), so grace=7 is the largest value a policy can
      // ever reach this calculator with for increment=15. This confirms the fix is load-bearing
      // end-to-end: at that boundary the two grace conditions
      // (`remainder >= increment - grace` and `remainder <= grace`) partition remainder 1..14
      // cleanly in half with no overlap — remainder=7 (the floor-grace edge) resolves to floor,
      // and remainder=8 (the ceil-grace edge, one past it) resolves to ceil.
      it('remainder=7 (== grace) rounds to the floor boundary', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(7), // 15-min increment: floor=0, ceil=15, remainder=7
          breaks: [],
          policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 7 }),
        });
        expect(result.paidMinutes).toBe(0);
      });

      it('remainder=8 (== increment - grace) rounds to the ceil boundary', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(8), // 15-min increment: floor=0, ceil=15, remainder=8
          breaks: [],
          policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 7 }),
        });
        expect(result.paidMinutes).toBe(15);
      });

      it('sweeps every remainder 1..14 and finds a clean floor/ceil partition with no overlap', () => {
        for (let remainder = 1; remainder <= 14; remainder += 1) {
          const result = computePaidMinutes({
            clockInAt: baseClockIn,
            clockOutAt: clockOutAfterMinutes(remainder),
            breaks: [],
            policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 7 }),
          });
          const expected = remainder <= 7 ? 0 : 15;
          expect(result.paidMinutes).toBe(expected);
        }
      });
    });
  });

  describe('explicit break vs. auto-deduct precedence (§8.1 steps 2-3)', () => {
    it('an explicit break always counts, with no auto-deduct policy configured', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480), // 8h shift
        breaks: [{ breakStartAt: clockOutAfterMinutes(200), breakEndAt: clockOutAfterMinutes(230) }], // 30-min explicit break
        policy: policy({ autoDeductBreakMinutes: 0, autoDeductBreakThresholdMinutes: null }),
      });
      expect(result).toEqual({ breakMinutes: 30, paidMinutes: 450 });
    });

    it('auto-deduct is a FALLBACK, never stacked on top of a real explicit break', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480), // 8h shift, exceeds a 300-min threshold
        breaks: [{ breakStartAt: clockOutAfterMinutes(200), breakEndAt: clockOutAfterMinutes(230) }], // 30-min explicit break taken
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
      });
      // Must be 30 (the real break), NOT 30+60=90 and NOT the auto-deduct 60 replacing it.
      expect(result.breakMinutes).toBe(30);
      expect(result.paidMinutes).toBe(450);
    });

    it('auto-deduct fires when there is no explicit break AND the shift exceeds the threshold', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480),
        breaks: [],
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
      });
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 420 });
    });

    it('does NOT auto-deduct when the only break is still open (breakEndAt: null, treated as no explicit break)', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480),
        breaks: [{ breakStartAt: clockOutAfterMinutes(200), breakEndAt: null }], // never punched back in
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
      });
      // An open break (breakEndAt: null) contributes 0 explicit break minutes, which falls
      // through to the auto-deduct fallback exactly as if no break had been started at all.
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 420 });
    });

    describe('multiple breaks per shift (TDD §8.1 revision note, 2026-09-24)', () => {
      it('0 breaks: breakMinutes is 0', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [],
          policy: policy({ autoDeductBreakMinutes: 0, autoDeductBreakThresholdMinutes: null }),
        });
        expect(result).toEqual({ breakMinutes: 0, paidMinutes: 480 });
      });

      it('1 closed break: sums to that break alone', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [{ breakStartAt: clockOutAfterMinutes(100), breakEndAt: clockOutAfterMinutes(130) }],
          policy: policy({ autoDeductBreakMinutes: 0, autoDeductBreakThresholdMinutes: null }),
        });
        expect(result).toEqual({ breakMinutes: 30, paidMinutes: 450 });
      });

      it('N closed breaks are summed correctly', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [
            { breakStartAt: clockOutAfterMinutes(60), breakEndAt: clockOutAfterMinutes(75) }, // 15 min
            { breakStartAt: clockOutAfterMinutes(200), breakEndAt: clockOutAfterMinutes(230) }, // 30 min
            { breakStartAt: clockOutAfterMinutes(300), breakEndAt: clockOutAfterMinutes(310) }, // 10 min
          ],
          policy: policy({ autoDeductBreakMinutes: 0, autoDeductBreakThresholdMinutes: null }),
        });
        expect(result).toEqual({ breakMinutes: 55, paidMinutes: 425 });
      });

      it('an open break mixed with closed ones contributes 0 for the open one, sums the rest', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [
            { breakStartAt: clockOutAfterMinutes(60), breakEndAt: clockOutAfterMinutes(75) }, // 15 min, closed
            { breakStartAt: clockOutAfterMinutes(400), breakEndAt: null }, // open, contributes 0
          ],
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        // 15 (closed) + 0 (open) = 15, non-zero so auto-deduct fallback must NOT fire.
        expect(result).toEqual({ breakMinutes: 15, paidMinutes: 465 });
      });

      it('auto-deduct fallback only fires when the SUMMED breakMinutes across all breaks is 0', () => {
        const withOnlyOpenBreaks = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [
            { breakStartAt: clockOutAfterMinutes(100), breakEndAt: null },
            { breakStartAt: clockOutAfterMinutes(300), breakEndAt: null },
          ],
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        // Every break is open (0 summed break minutes) -> fallback fires.
        expect(withOnlyOpenBreaks).toEqual({ breakMinutes: 60, paidMinutes: 420 });

        const withOneClosedBreak = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [
            { breakStartAt: clockOutAfterMinutes(100), breakEndAt: clockOutAfterMinutes(101) }, // 1 min closed
            { breakStartAt: clockOutAfterMinutes(300), breakEndAt: null },
          ],
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        // A single non-zero summed break minute is enough to suppress the fallback entirely.
        expect(withOneClosedBreak).toEqual({ breakMinutes: 1, paidMinutes: 479 });
      });
    });

    describe('exact-threshold boundary: workedMinutes === threshold', () => {
      it('does NOT auto-deduct when adjustedMinutes exactly equals the threshold (strict >)', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(300),
          breaks: [],
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        expect(result).toEqual({ breakMinutes: 0, paidMinutes: 300 });
      });

      it('DOES auto-deduct at exactly one minute past the threshold', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(301),
          breaks: [],
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        expect(result).toEqual({ breakMinutes: 60, paidMinutes: 241 });
      });

      it('evaluates the threshold against the POST-ROUNDING total, not the raw worked minutes', () => {
        // raw = 299 (below the 300 threshold), but a 15-min UP rounding pushes it to 300 —
        // still not > 300, so no auto-deduct. This is the "auto-deduct applies to the
        // post-rounding total" ordering the TDD's own pseudocode comment fixes.
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(299),
          breaks: [],
          policy: policy({
            roundingIncrementMinutes: 15,
            roundingDirection: 'UP',
            autoDeductBreakMinutes: 60,
            autoDeductBreakThresholdMinutes: 300,
          }),
        });
        expect(result).toEqual({ breakMinutes: 0, paidMinutes: 300 });
      });
    });

    it('autoDeductBreakThresholdMinutes: null means auto-deduct never triggers, regardless of shift length', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(1000),
        breaks: [],
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: null }),
      });
      expect(result).toEqual({ breakMinutes: 0, paidMinutes: 1000 });
    });
  });

  describe('jurisdiction rules (TDD §8.1/§8.2 revision note, 2026-09-24) — step 5, additive only', () => {
    it('policy.jurisdictionRule undefined: no dailyOvertimeMinutes/mealBreakViolation keys at all', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480),
        breaks: [],
        policy: policy(),
      });
      expect(result).toEqual({ breakMinutes: 0, paidMinutes: 480 });
      expect(result).not.toHaveProperty('dailyOvertimeMinutes');
      expect(result).not.toHaveProperty('mealBreakViolation');
    });

    describe('(a) California-style >8hr/day daily overtime', () => {
      it('classifies minutes beyond the 480-min (8hr) threshold as OT, without changing paidMinutes', () => {
        // 9.5h shift (570 min), no break, no auto-deduct configured.
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(570),
          breaks: [],
          policy: policy({ jurisdictionRule: { dailyOvertimeThresholdMinutes: 480, mealBreak: null } }),
        });
        // paidMinutes is the SAME real total (regular + OT combined) — OT is a classification,
        // never a silent alteration of the underlying paid time.
        expect(result.paidMinutes).toBe(570);
        expect(result.breakMinutes).toBe(0);
        expect(result.dailyOvertimeMinutes).toBe(90); // 570 - 480
        expect(result).not.toHaveProperty('mealBreakViolation'); // no mealBreak rule configured
      });

      it('does not flag OT when paidMinutes is at or below the threshold', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(480),
          breaks: [],
          policy: policy({ jurisdictionRule: { dailyOvertimeThresholdMinutes: 480, mealBreak: null } }),
        });
        expect(result.paidMinutes).toBe(480);
        expect(result.dailyOvertimeMinutes).toBe(0);
      });
    });

    describe('(b) missed/short meal break — visibility flag only, never alters paid time', () => {
      it('flags a violation when the shift exceeds requiredAfterMinutes with no break at all', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(360), // 6h, past a 300-min (5h) meal-break trigger
          breaks: [],
          policy: policy({
            jurisdictionRule: { dailyOvertimeThresholdMinutes: null, mealBreak: { requiredAfterMinutes: 300, minimumDurationMinutes: 30 } },
          }),
        });
        expect(result.mealBreakViolation).toBe(true);
        // Never a silent alteration of paidMinutes/breakMinutes — the real worked/paid time is
        // untouched, the missed break is a signal surfaced to a manager, not an auto-deduct.
        expect(result.breakMinutes).toBe(0);
        expect(result.paidMinutes).toBe(360);
        expect(result).not.toHaveProperty('dailyOvertimeMinutes'); // no daily-OT rule configured
      });

      it('flags a violation when a break was taken but is shorter than minimumDurationMinutes', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(360),
          breaks: [{ breakStartAt: clockOutAfterMinutes(150), breakEndAt: clockOutAfterMinutes(160) }], // 10-min break
          policy: policy({
            jurisdictionRule: { dailyOvertimeThresholdMinutes: null, mealBreak: { requiredAfterMinutes: 300, minimumDurationMinutes: 30 } },
          }),
        });
        expect(result.mealBreakViolation).toBe(true);
        expect(result.breakMinutes).toBe(10); // real explicit break minutes, unchanged by the flag
        expect(result.paidMinutes).toBe(350);
      });

      it('does not flag when a break meets minimumDurationMinutes', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(360),
          breaks: [{ breakStartAt: clockOutAfterMinutes(150), breakEndAt: clockOutAfterMinutes(180) }], // 30-min break
          policy: policy({
            jurisdictionRule: { dailyOvertimeThresholdMinutes: null, mealBreak: { requiredAfterMinutes: 300, minimumDurationMinutes: 30 } },
          }),
        });
        expect(result.mealBreakViolation).toBe(false);
      });

      it('does not flag when the shift never exceeds requiredAfterMinutes', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(200),
          breaks: [],
          policy: policy({
            jurisdictionRule: { dailyOvertimeThresholdMinutes: null, mealBreak: { requiredAfterMinutes: 300, minimumDurationMinutes: 30 } },
          }),
        });
        expect(result.mealBreakViolation).toBe(false);
      });
    });

    describe('(c) interaction ordering: rounding -> auto-deduct -> jurisdiction rules, no double-counting', () => {
      it('daily-OT and meal-break classification apply to the already-rounded, already-auto-deducted paidMinutes, and never change breakMinutes/paidMinutes relative to the no-jurisdiction-rule case', () => {
        const basePolicyOverrides = {
          roundingIncrementMinutes: 15,
          roundingDirection: 'UP' as const,
          autoDeductBreakMinutes: 30,
          autoDeductBreakThresholdMinutes: 300,
        };
        const clockOutAt = clockOutAfterMinutes(571); // rounds UP to 585 (9h45m), no explicit break -> auto-deduct 30

        const withoutJurisdictionRule = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt,
          breaks: [],
          policy: policy(basePolicyOverrides),
        });
        const withJurisdictionRule = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt,
          breaks: [],
          policy: policy({
            ...basePolicyOverrides,
            jurisdictionRule: {
              dailyOvertimeThresholdMinutes: 480,
              mealBreak: { requiredAfterMinutes: 300, minimumDurationMinutes: 30 },
            },
          }),
        });

        // Rounding + auto-deduct alone: adjusted=585, breakMinutes=30 (fallback fired), paidMinutes=555.
        expect(withoutJurisdictionRule).toEqual({ breakMinutes: 30, paidMinutes: 555 });

        // Adding jurisdiction rules must NOT change breakMinutes/paidMinutes at all (no double
        // deduction, no silent alteration) — it only adds the two classification keys on top,
        // computed from that same final paidMinutes=555.
        expect(withJurisdictionRule.breakMinutes).toBe(withoutJurisdictionRule.breakMinutes);
        expect(withJurisdictionRule.paidMinutes).toBe(withoutJurisdictionRule.paidMinutes);
        expect(withJurisdictionRule.dailyOvertimeMinutes).toBe(75); // 555 - 480
        // auto-deducted 30-min break (the real, already-counted break) is < the 30-min meal-break
        // minimum required, so the auto-deduct fallback minute count does NOT satisfy the meal-break
        // rule as a real employee-taken break would — flag fires, still without touching paid time.
        expect(withJurisdictionRule.mealBreakViolation).toBe(true);
      });
    });
  });

  describe('paidMinutes floor at zero', () => {
    it('never returns a negative paidMinutes even if breakMinutes would exceed the worked total', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(10),
        breaks: [],
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 5 }),
      });
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 0 });
    });
  });
});
