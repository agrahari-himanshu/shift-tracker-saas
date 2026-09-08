import { useEffect, useMemo, useState } from 'react';

export interface UseCountdownReturn {
  /** Whole minutes remaining (clamped to 0). */
  minutes: number;
  /** Whole seconds remaining within the current minute (clamped to 0). */
  seconds: number;
  /** Total whole seconds remaining (clamped to 0). */
  totalSeconds: number;
  /** `true` once `targetIso` has passed (or is `null`). */
  isExpired: boolean;
  /** `m:ss` display string, e.g. `9:59`. */
  formatted: string;
}

function remainingSeconds(targetIso: string | null): number {
  if (!targetIso) return 0;
  const diffMs = new Date(targetIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / 1000));
}

/**
 * Pure countdown hook (frontend TDD §4.1) — ticks a `targetIso` expiry down to
 * `0:00` on a 1s interval. No fetching/subscriptions; the caller supplies the
 * expiry timestamp (e.g. `EnrollmentCodeResponse.expiresAt`) as a prop/state
 * value. Used by `EnrollmentCodeDisplay`'s live countdown.
 */
export function useCountdown(targetIso: string | null): UseCountdownReturn {
  const [totalSeconds, setTotalSeconds] = useState(() => remainingSeconds(targetIso));

  useEffect(() => {
    setTotalSeconds(remainingSeconds(targetIso));

    if (!targetIso) return;

    const interval = setInterval(() => {
      setTotalSeconds(remainingSeconds(targetIso));
    }, 1000);

    return () => clearInterval(interval);
  }, [targetIso]);

  return useMemo(() => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return {
      minutes,
      seconds,
      totalSeconds,
      isExpired: totalSeconds <= 0,
      formatted: `${minutes}:${seconds.toString().padStart(2, '0')}`,
    };
  }, [totalSeconds]);
}
