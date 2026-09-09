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
        breakStartAt: null,
        breakEndAt: null,
        policy: null,
      });
      expect(result).toEqual({ breakMinutes: 0, paidMinutes: 125 });
    });

    it('still subtracts an explicit break even with no policy', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(180),
        breakStartAt: clockOutAfterMinutes(60),
        breakEndAt: clockOutAfterMinutes(90),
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
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'UP', gracePeriodMinutes: 14 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('leaves an exact multiple of the increment unchanged', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(60),
        breakStartAt: null,
        breakEndAt: null,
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
        breakStartAt: null,
        breakEndAt: null,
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
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 5 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('with gracePeriodMinutes=0, falls back to a plain nearest-boundary rounding', () => {
      // remainder = 58 % 15 = 13 -> 13 > 7.5 (raw midpoint) -> ceil (60).
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(58),
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 0 }),
      });
      expect(result.paidMinutes).toBe(60);
    });

    it('snaps DOWN when the remainder is below the raw midpoint with no grace', () => {
      // remainder = 46 % 15 = 1 -> 1 < 7.5 -> floor (45).
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(46),
        breakStartAt: null,
        breakEndAt: null,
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
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 5 }),
      });
      expect(result.paidMinutes).toBe(45);
    });

    it('an exact multiple of the increment is never rounded (remainder === 0 short-circuits)', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(90),
        breakStartAt: null,
        breakEndAt: null,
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
          breakStartAt: null,
          breakEndAt: null,
          policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 7 }),
        });
        expect(result.paidMinutes).toBe(0);
      });

      it('remainder=8 (== increment - grace) rounds to the ceil boundary', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(8), // 15-min increment: floor=0, ceil=15, remainder=8
          breakStartAt: null,
          breakEndAt: null,
          policy: policy({ roundingIncrementMinutes: 15, roundingDirection: 'NEAREST', gracePeriodMinutes: 7 }),
        });
        expect(result.paidMinutes).toBe(15);
      });

      it('sweeps every remainder 1..14 and finds a clean floor/ceil partition with no overlap', () => {
        for (let remainder = 1; remainder <= 14; remainder += 1) {
          const result = computePaidMinutes({
            clockInAt: baseClockIn,
            clockOutAt: clockOutAfterMinutes(remainder),
            breakStartAt: null,
            breakEndAt: null,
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
        breakStartAt: clockOutAfterMinutes(200),
        breakEndAt: clockOutAfterMinutes(230), // 30-min explicit break
        policy: policy({ autoDeductBreakMinutes: 0, autoDeductBreakThresholdMinutes: null }),
      });
      expect(result).toEqual({ breakMinutes: 30, paidMinutes: 450 });
    });

    it('auto-deduct is a FALLBACK, never stacked on top of a real explicit break', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480), // 8h shift, exceeds a 300-min threshold
        breakStartAt: clockOutAfterMinutes(200),
        breakEndAt: clockOutAfterMinutes(230), // 30-min explicit break taken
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
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
      });
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 420 });
    });

    it('does NOT auto-deduct when only one side of a break pair is set (treated as no explicit break)', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(480),
        breakStartAt: clockOutAfterMinutes(200),
        breakEndAt: null, // never punched back in
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
      });
      // breakStartAt without breakEndAt computes 0 explicit break minutes, which falls through
      // to the auto-deduct fallback exactly as if no break had been started at all.
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 420 });
    });

    describe('exact-threshold boundary: workedMinutes === threshold', () => {
      it('does NOT auto-deduct when adjustedMinutes exactly equals the threshold (strict >)', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(300),
          breakStartAt: null,
          breakEndAt: null,
          policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 300 }),
        });
        expect(result).toEqual({ breakMinutes: 0, paidMinutes: 300 });
      });

      it('DOES auto-deduct at exactly one minute past the threshold', () => {
        const result = computePaidMinutes({
          clockInAt: baseClockIn,
          clockOutAt: clockOutAfterMinutes(301),
          breakStartAt: null,
          breakEndAt: null,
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
          breakStartAt: null,
          breakEndAt: null,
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
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: null }),
      });
      expect(result).toEqual({ breakMinutes: 0, paidMinutes: 1000 });
    });
  });

  describe('paidMinutes floor at zero', () => {
    it('never returns a negative paidMinutes even if breakMinutes would exceed the worked total', () => {
      const result = computePaidMinutes({
        clockInAt: baseClockIn,
        clockOutAt: clockOutAfterMinutes(10),
        breakStartAt: null,
        breakEndAt: null,
        policy: policy({ autoDeductBreakMinutes: 60, autoDeductBreakThresholdMinutes: 5 }),
      });
      expect(result).toEqual({ breakMinutes: 60, paidMinutes: 0 });
    });
  });
});
