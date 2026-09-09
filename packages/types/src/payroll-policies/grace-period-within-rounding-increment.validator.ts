import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * TDD §8.1 revision note (2026-09-09, product-owner) — `applyRounding()`'s `NEAREST` branch is
 * only well-defined when `gracePeriodMinutes <= Math.floor(roundingIncrementMinutes / 2)`; past
 * that bound the ceil/floor grace conditions overlap and the ceil-check (evaluated first)
 * silently wins the overlap region even when the true nearest boundary is floor. Rather than add
 * tie-break branch logic to the calculator for a configuration no real payroll policy would set,
 * the fix is enforced here at the policy-configuration boundary (fail-closed, TDD §4.1): reject
 * any policy whose `gracePeriodMinutes` exceeds that bound before it ever reaches the calculator.
 */
@ValidatorConstraint({ name: 'GracePeriodWithinRoundingIncrement' })
export class GracePeriodWithinRoundingIncrementConstraint implements ValidatorConstraintInterface {
  validate(gracePeriodMinutes: number, args: ValidationArguments): boolean {
    const object = args.object as { roundingIncrementMinutes?: number };
    const roundingIncrementMinutes = object.roundingIncrementMinutes;

    if (typeof roundingIncrementMinutes !== 'number' || typeof gracePeriodMinutes !== 'number') {
      // Let @IsInt()/@Min() on the individual fields report the real problem; this constraint
      // only judges the relationship between two already-well-formed numbers.
      return true;
    }

    return gracePeriodMinutes <= Math.floor(roundingIncrementMinutes / 2);
  }

  defaultMessage(args: ValidationArguments): string {
    const object = args.object as { roundingIncrementMinutes?: number };
    const bound = Math.floor((object.roundingIncrementMinutes ?? 0) / 2);
    return `gracePeriodMinutes must be less than or equal to Math.floor(roundingIncrementMinutes / 2) (${bound})`;
  }
}

export function GracePeriodWithinRoundingIncrement(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: GracePeriodWithinRoundingIncrementConstraint,
    });
  };
}
