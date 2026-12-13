/**
 * When the talk box closes by itself (the agent walked off), the user may still be typing. Their next
 * keys must not reach the boss's controls (WASD would walk the boss, E would act). Text keys are
 * swallowed until the typing pauses for GUARD_MS or a non-text key (an arrow, Esc, Tab, a shortcut) is pressed.
 */

/** How long a pause in typing ends the guard. */
export const GUARD_MS = 400;

export interface TypingGuard {
  /** Keys before this time (ms) still count as the typing that was going on. */
  readonly until: number;
}

export interface KeyLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}

export interface KeyRoute {
  readonly swallow: boolean;
  readonly guard: TypingGuard | null;
}

const TEXT_KEYS: ReadonlySet<string> = new Set(['Backspace', 'Delete', 'Enter']);
const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'CapsLock', 'Dead', 'Process', 'Unidentified']);

export function guardAfterLetGo(now: number): TypingGuard {
  return { until: now + GUARD_MS };
}

function isTextKey(e: KeyLike): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  return e.key.length === 1 || TEXT_KEYS.has(e.key);
}

/** Whether to swallow this key, and the guard that is left after it. */
export function routeKey(guard: TypingGuard | null, e: KeyLike, now: number): KeyRoute {
  if (!guard || now > guard.until) return { swallow: false, guard: null };
  if (MODIFIERS.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) return { swallow: false, guard };
  if (!isTextKey(e)) return { swallow: false, guard: null };
  return { swallow: true, guard: { until: now + GUARD_MS } };
}
