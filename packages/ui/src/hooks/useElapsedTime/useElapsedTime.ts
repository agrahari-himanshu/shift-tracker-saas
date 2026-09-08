import { useEffect, useMemo, useState } from 'react';

export interface UseElapsedTimeReturn {
  /** Total whole seconds elapsed since `startIso` (clamped to 0). */
  totalSeconds: number;
  /** `h:mm:ss` (once >= 1 hour) or `m:ss` display string, e.g. `1:30:00` / `9:59`. */
  formatted: string;
}

function elapsedSeconds(startIso: string | null): number {
  if (!startIso) return 0;
  const diffMs = Date.now() - new Date(startIso).getTime();
  return Math.max(0, Math.floor(diffMs / 1000));
}

/**
 * Pure elapsed-time hook (frontend TDD §4.1) — the counting-up counterpart to
 * `useCountdown`. Ticks the time since a `startIso` timestamp (e.g. a
 * `TimeLog.clockInAt`) up on a 1s interval. No fetching/subscriptions; the
 * caller supplies the start timestamp as a prop/state value. Backs the
 * kiosk's active-shift display (`ActiveShiftPanel`).
 */
export function useElapsedTime(startIso: string | null): UseElapsedTimeReturn {
  const [totalSeconds, setTotalSeconds] = useState(() => elapsedSeconds(startIso));

  useEffect(() => {
    setTotalSeconds(elapsedSeconds(startIso));

    if (!startIso) return;

    const interval = setInterval(() => {
      setTotalSeconds(elapsedSeconds(startIso));
    }, 1000);

    return () => clearInterval(interval);
  }, [startIso]);

  return useMemo(() => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const formatted =
      hours > 0
        ? `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        : `${minutes}:${seconds.toString().padStart(2, '0')}`;
    return { totalSeconds, formatted };
  }, [totalSeconds]);
}
