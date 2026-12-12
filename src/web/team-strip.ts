import type { MemberState } from '../core/progress';

/**
 * The team row's strip (UI-F01): one small square per helper in the reserved status colours, so
 * "14 helpers" reads at a glance as how many work, finished, failed or wait on you. Pure.
 */

export type StripTone = 'needs' | 'error' | 'working' | 'done';

export interface HelperState {
  readonly waiting: boolean;
  /** What the progress tracker knows (null when it has not seen the hire). */
  readonly member: MemberState | null;
  /** Failing tool calls in a row right now. */
  readonly failing: boolean;
}

export const STRIP_MAX = 16;

const ORDER: readonly StripTone[] = ['needs', 'error', 'working', 'done'];

export function helperTone(h: HelperState): StripTone {
  if (h.waiting) return 'needs';
  if (h.member === 'failed' || h.failing) return 'error';
  if (h.member === 'done') return 'done';
  return 'working';
}

export interface TeamSummary {
  /** Squares to draw, most urgent first, at most STRIP_MAX. */
  readonly tones: readonly StripTone[];
  /** Helpers not drawn. */
  readonly more: number;
  /** Helpers still at work (working or waiting on you). */
  readonly busy: number;
}

export function teamSummary(helpers: readonly HelperState[]): TeamSummary {
  const all = helpers.map(helperTone).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return {
    tones: all.slice(0, STRIP_MAX),
    more: Math.max(0, all.length - STRIP_MAX),
    busy: all.filter((t) => t === 'working' || t === 'needs').length,
  };
}
