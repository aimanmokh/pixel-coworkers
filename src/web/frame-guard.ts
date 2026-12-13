/**
 * One frame's work, run so that a throw skips that frame instead of ending the animation loop
 * (QA-01: a single bad frame used to freeze the office for good). Each distinct error is
 * reported once, not sixty times a second.
 */

/** Distinct errors remembered; past this the oldest are forgotten and may be reported again. */
const MAX_REMEMBERED = 32;

const describe = (err: unknown): string => (err instanceof Error ? `${err.name}: ${err.message}` : String(err));

export function guardFrame(update: (now: number) => void, report: (err: unknown) => void): (now: number) => void {
  const seen = new Set<string>();
  return (now) => {
    try {
      update(now);
    } catch (err) {
      const key = describe(err);
      if (seen.has(key)) return;
      if (seen.size >= MAX_REMEMBERED) seen.delete(seen.values().next().value!);
      seen.add(key);
      report(err);
    }
  };
}

/** The page's report: the console, where the error and its stack are kept for a bug report. */
export function reportFrameError(err: unknown): void {
  console.error('[pixel-coworkers] a frame failed and was skipped; the office keeps running', err);
}

/** The animation loop: `update` every frame, guarded, so the office never freezes on one bad frame. */
export function runLoop(update: (now: number) => void, report: (err: unknown) => void = reportFrameError): void {
  const guarded = guardFrame(update, report);
  const loop = (now: number): void => {
    guarded(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
