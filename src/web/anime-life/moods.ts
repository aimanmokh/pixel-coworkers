import type { Act } from '../../core/director';
import type { Face } from '../../core/mood';
import type { AnimeMood } from '../anime/types';
import type { Effect } from '../character-types';
import { hash } from '../people/look';
import { GESTURE_MS, gestureAt, type Gesture, type HeadOffset } from './gestures';

/**
 * Moods from what really happens. A steady mood says what someone is in the middle of; a reaction
 * is one gesture and a mood for one event. Someone waiting for you never looks pleased or angry,
 * so a face cannot contradict the amber hand over it.
 */

export interface MoodFacts {
  readonly sid: string;
  readonly asleep: boolean;
  readonly waiting: boolean;
  readonly failStreak: number;
  readonly act: Act | null;
  readonly petting: boolean;
  /** Time since anything happened in their session. */
  readonly idleMs: number;
  readonly face: Face;
}

const SLEEPY_AFTER_MS = 90_000;
/** Failures in a row before someone is fed up. */
export const STUCK_AT = 3;

/** On for `onMs` of every `everyMs`, on each person's own clock: a mood shows now and then, not all day. */
function beat(sid: string, now: number, onMs: number, everyMs: number): boolean {
  return (now + (hash(`${sid}:mood`) % everyMs)) % everyMs < onMs;
}

export function steadyMood(f: MoodFacts, now: number): AnimeMood | null {
  if (f.waiting) return beat(f.sid, now, 3000, 9000) ? 'worried' : null;
  if (f.asleep) return 'sleep';
  if (f.petting) return 'love';
  if (f.failStreak >= STUCK_AT && f.act !== null) return beat(f.sid, now, 2500, 10_000) ? 'worried' : null;
  if (f.act === 'think') return beat(f.sid, now, 5000, 8000) ? 'think' : null;
  if (f.act === 'plan') return beat(f.sid, now, 2500, 8000) ? 'think' : null;
  if (f.act !== null) return null;
  if (f.face === 'happy' || f.face === 'surprised') return f.face;
  const drowsy = f.idleMs > SLEEPY_AFTER_MS || f.face === 'tired' || f.face === 'yawn';
  return drowsy && beat(f.sid, now, 2400, 9000) ? 'sleepy' : null;
}

export type AnimeEvent =
  | 'done' | 'passed' | 'recovered' | 'shipped' | 'failed' | 'stuck' | 'denied' | 'interrupted' | 'startled'
  | 'needs-you' | 'told' | 'briefed' | 'asked' | 'high-five' | 'joke' | 'heard-joke' | 'agreed' | 'greeted';

export interface Reaction {
  readonly gesture: Gesture | null;
  readonly mood: AnimeMood | null;
  /** How long the mood stays. */
  readonly ms: number;
  /** A higher one cuts in on a lower one. */
  readonly rank: number;
}

export const REACTIONS: Readonly<Record<AnimeEvent, Reaction>> = {
  'needs-you': { gesture: null, mood: 'surprised', ms: 1000, rank: 5 },
  startled: { gesture: null, mood: 'surprised', ms: 900, rank: 4 },
  stuck: { gesture: 'sigh', mood: 'angry', ms: 2400, rank: 4 },
  failed: { gesture: 'shake', mood: 'worried', ms: 2600, rank: 3 },
  recovered: { gesture: 'nod', mood: 'excited', ms: 2400, rank: 3 },
  shipped: { gesture: 'nod', mood: 'excited', ms: 2400, rank: 3 },
  done: { gesture: 'nod', mood: 'happy', ms: 2400, rank: 3 },
  told: { gesture: 'listen', mood: null, ms: 1500, rank: 3 },
  briefed: { gesture: 'listen', mood: null, ms: 1500, rank: 3 },
  passed: { gesture: 'nod', mood: 'happy', ms: 1800, rank: 2 },
  denied: { gesture: 'tilt', mood: 'huh', ms: 1900, rank: 2 },
  asked: { gesture: 'tilt', mood: 'huh', ms: 1900, rank: 2 },
  interrupted: { gesture: null, mood: 'surprised', ms: 900, rank: 2 },
  'high-five': { gesture: 'laugh', mood: 'laugh', ms: 2000, rank: 2 },
  joke: { gesture: 'laugh', mood: 'laugh', ms: 1500, rank: 1 },
  'heard-joke': { gesture: null, mood: 'happy', ms: 1400, rank: 1 },
  agreed: { gesture: 'nod', mood: 'happy', ms: 1300, rank: 1 },
  greeted: { gesture: null, mood: 'happy', ms: 1300, rank: 1 },
};

const BY_EFFECT: Readonly<Partial<Record<Effect['kind'], AnimeEvent>>> = {
  pass: 'passed', recover: 'recovered', ship: 'shipped', fail: 'failed', error: 'failed', denied: 'denied', interrupt: 'interrupted', startle: 'startled',
};

/** What a flash over someone's head (a tool result) means for them. */
export function effectEvent(kind: Effect['kind'], failStreak: number): AnimeEvent | null {
  const e = BY_EFFECT[kind] ?? null;
  return e === 'failed' && failStreak >= STUCK_AT ? 'stuck' : e;
}

const BY_LINE: Readonly<Record<string, AnimeEvent>> = { haha: 'joke', '😄': 'joke', '👍': 'agreed', '🙂': 'greeted', '🤔': 'asked' };

/** What a line of small talk does to whoever says it. */
export function chatEvent(line: string): AnimeEvent | null {
  return Object.hasOwn(BY_LINE, line) ? BY_LINE[line]! : null;
}

/** The same event again within this is the same moment, not a new one. */
const REPEAT_MS = 6000;

/** One person's reaction under way. */
export class Reactions {
  private current: { readonly event: AnimeEvent; readonly from: number } | null = null;
  private readonly last = new Map<AnimeEvent, number>();

  play(event: AnimeEvent, now: number): void {
    if (now - (this.last.get(event) ?? -Infinity) < REPEAT_MS) return;
    const running = this.current && !this.over(this.current, now) ? REACTIONS[this.current.event] : null;
    if (running && running.rank >= REACTIONS[event].rank) return;
    this.last.set(event, now);
    this.current = { event, from: now };
  }

  mood(now: number): AnimeMood | null {
    const c = this.current;
    return c && now - c.from < REACTIONS[c.event].ms ? REACTIONS[c.event].mood : null;
  }

  /** The head's part in it; none with reduced motion, where the mood says it all. */
  gesture(now: number, reduced: boolean): HeadOffset | null {
    const g = this.current && REACTIONS[this.current.event].gesture;
    return g && !reduced ? gestureAt(g, now - this.current!.from) : null;
  }

  private over(c: { readonly event: AnimeEvent; readonly from: number }, now: number): boolean {
    const { gesture, ms } = REACTIONS[c.event];
    return now - c.from >= Math.max(ms, gesture ? GESTURE_MS[gesture] : 0);
  }
}
