/**
 * TDD §8.5 — "the restaurant-local week starts Monday 00:00 in `Restaurant.timezone`... fixed
 * explicitly here since nothing else in the FDD/TDD defined it and both this check and any
 * future overtime work depend on a stable definition." This is the first caller of that
 * definition, but it's written generically (not `weekly-hour-cap`-specific) since TDD §8.5 talks
 * about it as if restaurant-local-time helpers should already be a shared concept.
 *
 * No date library is added for this (no `date-fns-tz`/`luxon` dependency exists anywhere in
 * this monorepo yet) — Node's built-in `Intl.DateTimeFormat` already knows IANA tz offsets
 * (including DST) for any `Restaurant.timezone` value, so a small "guess in UTC, then correct
 * against the real offset" helper covers this without a new dependency.
 */

const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZonedParts(instant: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(instant);

  const map: Record<string, string> = {};
  for (const part of parts) map[part.type] = part.value;

  // `hour12: false` can format midnight as "24" in some Intl implementations — normalize.
  const hour = Number(map.hour) % 24;

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/**
 * Given wall-clock components meant to be read as local time *in* `timeZone`, returns the real
 * UTC instant they correspond to. Standard "guess as UTC, measure the real offset at that
 * instant, correct" approach — accurate for the once-daily/once-weekly boundaries this codebase
 * needs (a rare DST-transition-second edge case is not one of §8.5's defined boundaries).
 */
function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const asZoned = getZonedParts(utcGuess, timeZone);
  const zonedAsIfUtc = Date.UTC(asZoned.year, asZoned.month - 1, asZoned.day, asZoned.hour, asZoned.minute, asZoned.second);
  const offsetMs = zonedAsIfUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

/**
 * Returns the UTC instant corresponding to Monday 00:00 restaurant-local time, for the week
 * containing `date`, in `timeZone`.
 */
export function startOfWeekInTimezone(date: Date, timeZone: string): Date {
  const local = getZonedParts(date, timeZone);
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' });
  const weekday = dtf.format(date);
  const daysSinceMonday = WEEKDAY_ORDER.indexOf(weekday);

  // Subtracting from the local calendar day (not the UTC instant) before re-anchoring to UTC
  // keeps this correct across a DST transition that falls inside the current week.
  const mondayGuess = new Date(Date.UTC(local.year, local.month - 1, local.day - daysSinceMonday, 0, 0, 0));
  const mondayParts = {
    year: mondayGuess.getUTCFullYear(),
    month: mondayGuess.getUTCMonth() + 1,
    day: mondayGuess.getUTCDate(),
  };

  return zonedWallTimeToUtc(mondayParts.year, mondayParts.month, mondayParts.day, 0, 0, 0, timeZone);
}
