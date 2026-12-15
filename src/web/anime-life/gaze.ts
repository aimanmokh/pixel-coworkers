import { hash } from '../people/look';
import { wrapDeg } from './heading';
import { HEAD_MAX } from './head-motion';

/**
 * What a person looks at, most pressing first: the boss talking to them, you when they need you,
 * the boss walking by, whoever they talk to or who briefs them, someone who just arrived, a quiet
 * glance around, and otherwise straight ahead at their work. Angles are screen-ground degrees.
 */

export interface GazeInput {
  /** Where the body faces now, and where it belongs: the desk, the seat, the board. */
  readonly body: number;
  readonly base: number;
  /** Seated: the body stays with the chair. */
  readonly rooted: boolean;
  readonly walking: boolean;
  readonly asleep: boolean;
  /** Where the boss is while talking to them. */
  readonly talkedTo: number | null;
  /** They wait for you: look out of the screen. */
  readonly viewer: boolean;
  /** The boss walking close by (noticer.ts decides who looks up). */
  readonly boss: number | null;
  readonly partner: number | null;
  readonly arrival: number | null;
  /** A glance around, relative to the body (idleGlance). */
  readonly idle: number;
}

export interface Gaze {
  /** Head relative to the body. */
  readonly turn: number;
  /** Where the body should turn to as well, or null to leave it. */
  readonly body: number | null;
}

const AHEAD: Gaze = { turn: 0, body: null };
/** Past this, someone is behind them and goes unseen unless they are spoken to. */
const SEEN_DEG = 125;
/** A standing person turns round for company further to the side than this (from where they belong, so they do not swing back). */
const FACE_DEG = 50;

function toward(g: GazeInput, angle: number, company: boolean, heard: boolean): Gaze | null {
  const off = wrapDeg(angle - g.body);
  const turns = company && !g.rooted && !g.walking && Math.abs(wrapDeg(angle - g.base)) > FACE_DEG;
  if (!turns && !heard && Math.abs(off) > SEEN_DEG) return null;
  return { turn: Math.max(-HEAD_MAX, Math.min(HEAD_MAX, off)), body: turns ? angle : null };
}

export function pickGaze(g: GazeInput): Gaze {
  if (g.asleep) return AHEAD;
  return (
    (g.talkedTo !== null ? toward(g, g.talkedTo, true, true) : null) ??
    (g.viewer ? toward(g, 0, false, true) : null) ??
    (g.boss !== null ? toward(g, g.boss, false, false) : null) ??
    (g.partner !== null ? toward(g, g.partner, true, false) : null) ??
    (g.arrival !== null ? toward(g, g.arrival, false, false) : null) ??
    (g.idle !== 0 ? { turn: g.idle, body: null } : AHEAD)
  );
}

const GLANCE_MS = 1500;

/** A quiet look to one side, on each person's own rhythm: rarer and smaller while they work. */
export function idleGlance(sid: string, now: number, busy: boolean): number {
  const h = hash(`${sid}:glance`);
  const period = (7000 + (h % 6000)) * (busy ? 2.5 : 1);
  const t = now + (h % 5000);
  if (t % period > GLANCE_MS) return 0;
  const roll = hash(`${sid}:${Math.floor(t / period)}:side`);
  return (roll % 2 ? 1 : -1) * (busy ? 15 + (roll % 12) : 25 + (roll % 40));
}
