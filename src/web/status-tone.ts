/**
 * Reserved status colours (docs/review/report-colour.md): one hue per state, used by the scene
 * markers and the sidebar alike. Nothing decorative may use them.
 */

export type Tone = 'working' | 'needs' | 'thinking' | 'error' | 'idle';

export const STATUS_COLOURS: Readonly<Record<Tone, string>> = {
  working: '#3ccf7a',
  needs: '#ffb224',
  thinking: '#8b7cf6',
  error: '#e5484d',
  idle: '#7d7a8c',
};

/** The amber that means "needs you", shared by the beacon, the roster and the UI accent. */
export const NEEDS_YOU = STATUS_COLOURS.needs;

const THINKING_ACTS: ReadonlySet<string> = new Set(['think', 'plan']);

export interface ToneInput {
  readonly waiting: boolean;
  readonly act: string | null;
  readonly failStreak: number;
}

export function toneOf(s: ToneInput): Tone {
  if (s.waiting) return 'needs';
  if (s.failStreak > 0) return 'error';
  if (s.act && THINKING_ACTS.has(s.act)) return 'thinking';
  return s.act ? 'working' : 'idle';
}
