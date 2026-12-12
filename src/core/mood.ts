import type { Act } from './director';

/**
 * Faces read real state: focused while working, thinking while thinking,
 * frustrated after real failures, happy for real wins, tired only when idle
 * late or after a long session. Idle people are never shown "working".
 */

export type Face = 'neutral' | 'focused' | 'happy' | 'frustrated' | 'surprised' | 'tired' | 'thinking' | 'yawn' | 'worried';
export type ReactionFace = 'happy' | 'frustrated' | 'surprised' | 'yawn';

export interface MoodInput {
  readonly act: Act | null;
  readonly waiting: boolean;
  readonly failStreak: number;
  readonly reaction: ReactionFace | null;
  readonly asleep: boolean;
  readonly sessionMs: number;
  /** Local hour of day, 0..24 with fractions. */
  readonly hour: number;
}

const WORK = new Set<Act>(['read', 'type', 'bash', 'browse', 'surf', 'plan', 'skill', 'mail', 'publish', 'design', 'archive', 'other']);
const LONG_SESSION_MS = 2 * 3600_000;
const isLate = (hour: number): boolean => hour >= 23 || hour < 5;

export function faceFor(m: MoodInput): Face {
  if (m.reaction) return m.reaction;
  if (m.waiting) return 'worried';
  if (m.asleep) return 'tired';
  if (m.failStreak >= 2 && m.act !== null) return 'frustrated';
  if (m.act === 'think') return 'thinking';
  if (m.act !== null && WORK.has(m.act)) return 'focused';
  if (m.act === null && (isLate(m.hour) || m.sessionMs > LONG_SESSION_MS)) return 'tired';
  return 'neutral';
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const BLINK_MS = 120;

/** Irregular, per-person blinking: every 2.2-5.5s, sometimes a double blink. */
export function blinking(who: string, now: number): boolean {
  const slotLen = 2200 + (hash(`${who}:ibi`) % 3300);
  const slot = Math.floor(now / slotLen);
  const h = hash(`${who}:${slot}`);
  const at = h % Math.max(1, slotLen - 600);
  const into = (now % slotLen) - at;
  if (into >= 0 && into < BLINK_MS) return true;
  return h % 7 === 0 && into >= BLINK_MS * 2 && into < BLINK_MS * 3;
}
