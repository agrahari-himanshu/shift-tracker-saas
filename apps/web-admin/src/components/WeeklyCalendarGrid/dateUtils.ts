/** Returns 7 consecutive ISO date strings (`YYYY-MM-DD`) starting at `weekStartDate`. */
export function getDaysOfWeek(weekStartDate: string): string[] {
  const start = new Date(`${weekStartDate}T00:00:00.000Z`);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
}

/** True if `isoInstant`'s UTC calendar date equals `isoDate` (`YYYY-MM-DD`). */
export function isOnDate(isoInstant: string, isoDate: string): boolean {
  return isoInstant.slice(0, 10) === isoDate;
}
