import type { Tile } from '../core/path';
import type { AgentEvent } from '../core/types';

/**
 * What the back rooms (Library, Archive, Boss) show of the agents: the boss's phone rings while
 * someone waits on you, the boss reacts to a report and to an interrupt, the check-out lamp burns
 * during a compaction, unfiled boxes pile up as context fills, books read stack on the nook table,
 * study lamps light under whoever sits there, and the library's "quiet" plaque glows when busy.
 */

export interface BackroomsState {
  /** Someone is waiting on you (a permission prompt or a question): the boss's phone blinks. */
  readonly waiting: boolean;
  /** Someone is at the check-out desk archiving (a compaction). */
  readonly archiveBusy: boolean;
  /** The boss's face just after a report: happy for a clean one, worried after failures. */
  readonly bossMood: 'happy' | 'worried' | null;
  /** The boss raises a hand for a moment when you interrupt. */
  readonly bossHand: boolean;
  /** Unfiled boxes by the check-out desk (0..4), from the fullest context window. */
  readonly contextBoxes: number;
  /** The pile teeters when a compaction is near. */
  readonly contextTeeter: boolean;
  /** Books looked up (web and skill) since each agent's last prompt. */
  readonly booksRead: number;
  /** Seats someone is sitting on, as "x,y". */
  readonly litSeats: ReadonlySet<string>;
  /** People in the Library. */
  readonly libraryCrowd: number;
}

export const QUIET_BACKROOMS: BackroomsState = {
  waiting: false,
  archiveBusy: false,
  bossMood: null,
  bossHand: false,
  contextBoxes: 0,
  contextTeeter: false,
  booksRead: 0,
  litSeats: new Set(),
  libraryCrowd: 0,
};

/** What the back rooms need to know about one person. */
export interface Person {
  readonly sid: string;
  readonly tile: Tile;
  readonly seated: boolean;
  readonly waiting: boolean;
  readonly act: string | null;
  /** At the station of their current action. */
  readonly arrived: boolean;
  /** When they last handed a report over (0: never). */
  readonly handedOver: number;
  readonly failStreak: number;
}

const MOOD_MS = 2500;
const HAND_MS = 1200;
/** From this share of the context window the pile teeters: a compaction is near. */
const TEETER = 0.85;

/** Boxes for a context share: one per fifth past the first, four at most. */
export function contextPile(share: number): { boxes: number; teeter: boolean } {
  return { boxes: Math.max(0, Math.min(4, Math.floor(share * 5))), teeter: share >= TEETER };
}

export class BackroomsTracker {
  private interruptedAt = -Infinity;
  private readonly shares = new Map<string, number>();
  private readonly books = new Map<string, number>();

  apply(ev: AgentEvent, now: number): void {
    if (ev.t === 'interrupt') this.interruptedAt = now;
    if (ev.t === 'context') this.shares.set(ev.sid, ev.limit > 0 ? ev.used / ev.limit : 0);
    if (ev.t === 'compact') this.shares.set(ev.sid, 0);
    if (ev.t === 'tool_start' && (ev.kind === 'web' || ev.kind === 'skill')) this.books.set(ev.sid, (this.books.get(ev.sid) ?? 0) + 1);
    if (ev.t === 'prompt') this.books.delete(ev.sid);
    if (ev.t === 'session_end') {
      this.books.delete(ev.sid);
      this.shares.delete(ev.sid);
    }
  }

  view(people: readonly Person[], now: number, roomAt: (x: number, y: number) => string): BackroomsState {
    const pile = contextPile(Math.max(0, ...this.shares.values()));
    return {
      waiting: people.some((p) => p.waiting),
      archiveBusy: people.some((p) => p.act === 'archive' && p.arrived),
      bossMood: moodAfterReport(people, now),
      bossHand: now - this.interruptedAt < HAND_MS,
      contextBoxes: pile.boxes,
      contextTeeter: pile.teeter,
      booksRead: [...this.books.values()].reduce((n, b) => n + b, 0),
      litSeats: new Set(people.filter((p) => p.seated).map((p) => `${p.tile.x},${p.tile.y}`)),
      libraryCrowd: people.filter((p) => roomAt(p.tile.x, p.tile.y) === 'Library').length,
    };
  }
}

function moodAfterReport(people: readonly Person[], now: number): BackroomsState['bossMood'] {
  const last = people.reduce<Person | null>((a, p) => (p.handedOver > 0 && (!a || p.handedOver > a.handedOver) ? p : a), null);
  if (!last || now - last.handedOver >= MOOD_MS) return null;
  return last.failStreak > 0 ? 'worried' : 'happy';
}

/** The parts of a character the back rooms read (structural, so tests need no Character). */
export interface Readable {
  readonly sid: string;
  readonly seated: boolean;
  readonly handedOver: number;
  readonly intent: { readonly arrivedAt: number | null } | null;
  currentTile(): Tile;
  arrived(): boolean;
  isWaiting(now: number): boolean;
  act(): string | null;
  failStreak(): number;
}

export function personOf(c: Readable, now: number): Person {
  return {
    sid: c.sid,
    tile: c.currentTile(),
    seated: c.seated && c.arrived(),
    waiting: c.isWaiting(now),
    act: c.act(),
    arrived: (c.intent?.arrivedAt ?? null) !== null,
    handedOver: c.handedOver,
    failStreak: c.failStreak(),
  };
}
