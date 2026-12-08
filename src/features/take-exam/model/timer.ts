/**
 * Exam countdown math (extracted in phase 8 from the take-exam page so the
 * server-clock logic is unit-testable). The deadline ALWAYS comes from the
 * server payload; the client clock is only corrected by the offset between
 * `server_now` and the local clock captured when the attempt was loaded.
 */

/** Milliseconds to add to the client clock to approximate the server clock. */
export function serverClockOffsetMs(serverNowIso: string, clientNowMs: number): number {
  const serverMs = new Date(serverNowIso).getTime();
  if (Number.isNaN(serverMs)) return 0;
  return serverMs - clientNowMs;
}

/** Whole seconds left until a deadline given in epoch ms, clamped at 0. */
export function remainingSecondsMs(deadlineMs: number, offsetMs: number, clientNowMs: number): number {
  if (!deadlineMs) return 0;
  return Math.max(0, Math.round((deadlineMs - (clientNowMs + offsetMs)) / 1000));
}

/** Whole seconds left until the deadline, clamped at 0. */
export function remainingSeconds(
  deadlineIso: string | null | undefined,
  offsetMs: number,
  clientNowMs: number,
): number {
  if (!deadlineIso) return 0;
  const deadlineMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadlineMs)) return 0;
  return remainingSecondsMs(deadlineMs, offsetMs, clientNowMs);
}

/** "MM:SS" parts for the countdown display (minutes may exceed 59). */
export function formatCountdown(totalSeconds: number): { mm: string; ss: string } {
  const s = Math.max(0, Math.floor(totalSeconds));
  return {
    mm: String(Math.floor(s / 60)).padStart(2, "0"),
    ss: String(s % 60).padStart(2, "0"),
  };
}

/** The countdown turns "danger" in the last 5 minutes. */
export function isTimeDanger(totalSeconds: number): boolean {
  return totalSeconds <= 300;
}
