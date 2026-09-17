import { useEffect, useState } from 'react';

/**
 * Pure wall-clock hook (frontend TDD §4.1) — the "what time is it right now"
 * counterpart to `useElapsedTime`/`useCountdown`. Ticks the current `Date` on
 * a 1s interval; no fetching/subscriptions, no props in. Backs the kiosk's
 * header clock chip (`KioskPunchView`).
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return now;
}
