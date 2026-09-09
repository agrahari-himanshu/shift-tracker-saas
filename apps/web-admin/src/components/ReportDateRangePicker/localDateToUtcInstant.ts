/**
 * Local-calendar-day → UTC-instant conversion (backend TDD §18.2's timezone
 * contract: the API only ever accepts UTC ISO instants; the *caller* is
 * responsible for converting a manager's selected local calendar days using
 * the restaurant's `Restaurant.timezone`). No date library dependency is
 * added here — same "no new library beyond what's already used" posture as
 * the backend CSV writer (TDD §18.3) — this uses the standard
 * `Intl.DateTimeFormat`-offset trick instead.
 *
 * Pure function: no context reads, no fetching — safe to call from inside a
 * pure component (frontend TDD §3 allows pure *computation*, just not side
 * effects/context/data access).
 */

/**
 * Returns the UTC-instant `Date` that corresponds to `hour:minute:second` on
 * `dateStr` (`YYYY-MM-DD`) as experienced in the IANA `timezone`.
 *
 * Algorithm: treat the requested local wall-clock time as if it were UTC
 * (`naiveUtc`), then ask `Intl.DateTimeFormat` what wall-clock time that same
 * instant actually displays as in `timezone`. The difference between the two
 * is the zone's current offset (already DST-correct for that specific
 * instant/date) — subtracting it from `naiveUtc` yields the real UTC instant.
 */
function localWallTimeToUtcInstant(
  dateStr: string,
  hour: number,
  minute: number,
  second: number,
  timezone: string,
): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const naiveUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(naiveUtc).reduce<Record<string, string>>((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});

  const zonedAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );

  const offsetMs = zonedAsUtc - naiveUtc.getTime();
  return new Date(naiveUtc.getTime() - offsetMs);
}

/** `startDate` of a report range: the requested local calendar day's 00:00:00 in `timezone`. */
export function localDateToUtcStartOfDay(dateStr: string, timezone: string): string {
  return localWallTimeToUtcInstant(dateStr, 0, 0, 0, timezone).toISOString();
}

/** `endDate` of a report range: the requested local calendar day's 23:59:59.999 in `timezone`. */
export function localDateToUtcEndOfDay(dateStr: string, timezone: string): string {
  const instant = localWallTimeToUtcInstant(dateStr, 23, 59, 59, timezone);
  return new Date(instant.getTime() + 999).toISOString();
}
