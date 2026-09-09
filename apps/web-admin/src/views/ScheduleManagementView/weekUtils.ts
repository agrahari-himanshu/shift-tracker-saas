/** Monday (UTC) of the week containing `date`. */
export function getMondayOfWeek(date: Date): string {
  const day = date.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + diffToMonday);
  return monday.toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Combines a `YYYY-MM-DD` date and `HH:mm` time into a UTC ISO instant. */
export function toIsoInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00.000Z`).toISOString();
}
