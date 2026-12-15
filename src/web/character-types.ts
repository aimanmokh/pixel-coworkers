import type { FlashKind, Intent } from '../core/director';
import type { Reservations } from '../core/reservations';
import type { Crowd } from '../core/crowd';
import type { Tile } from '../core/path';
import type { AgentEvent } from '../core/types';
import type { Weather } from '../core/routes';
import type { BossAt } from './boss-visit';
import type { BossPush } from './give-way';
import type { Character } from './character';

/** Shapes a coworker shares with the rest of the page: effects, bubbles, cards and the simulation context. */

export interface Effect {
  readonly kind: FlashKind | 'puff' | 'sweat' | 'startle' | 'confetti';
  readonly x: number;
  readonly y: number;
  readonly born: number;
}

export interface Bubble {
  readonly kind: 'speak' | 'note' | 'think' | 'thought' | 'ask' | 'zzz' | 'tag' | 'reply';
  readonly text: string;
  readonly title?: string;
  /** When set, the text is typed out from this moment over `typeMs`. */
  readonly since?: number;
  readonly typeMs?: number;
}

/** Typing speed for bubbles: ~35 chars/s, faster for long text so it finishes in time to read. */
export function typingMs(text: string, holdMs: number): number {
  return Math.min(text.length * 45, Math.max(900, holdMs * 0.5));
}

/** What a character needs from the rest of the office while it updates. */
export interface SimContext {
  res: Reservations;
  readonly live: boolean;
  locate(idOrName: string): Character | undefined;
  /** True if someone other than `who` stands on, or has claimed, this tile. */
  occupied(tile: Tile, who: string): boolean;
  /** Tile-by-tile bodies, so walkers never pass through each other. */
  readonly crowd: Crowd;
  /** Hour of the day, 0 to 24 (honours ?hour=). */
  readonly hour: number;
  readonly weather: Weather;
  /** Where the boss stands while walking the office (Walk as Boss): errands to the boss go there, or to the street door while they are outside. Null while seated. */
  bossAway?(): BossAt | null;
  /** The way ahead of a boss on foot whom someone is holding up: whoever is in it steps aside (give-way.ts). */
  bossPush?(): BossPush | null;
  /** An idle colleague who could join `who` for a two-person break (ping-pong). */
  partnerFor?(who: Character, now: number): Character | undefined;
}

export interface Card {
  readonly kind: 'code' | 'term';
  readonly title: string;
  readonly lines: Intent['lines'];
  readonly output: readonly string[];
  readonly failed: boolean;
}


export type PairKind = 'give' | 'receive' | 'highfive';

/** One side of a two-person moment, playing only between its start and end. */
export interface PairMoment {
  readonly kind: PairKind;
  readonly from: number;
  readonly until: number;
}

export function pairAt(pair: PairMoment | null, now: number): PairKind | null {
  return pair && now >= pair.from && now < pair.until ? pair.kind : null;
}

/** A high-five needs two people standing still within arm's reach. */
export function canHighFive(ax: number, ay: number, bx: number, by: number, bothStill: boolean, reachPx: number): boolean {
  return bothStill && Math.hypot(ax - bx, ay - by) <= reachPx;
}

/** A lead goes home when the session was closed, or after a long quiet spell; never in a replay. */
export function timeToLeave(s: { readonly live: boolean; readonly ended: boolean; readonly quietMs: number; readonly leaveAfterMs: number }): boolean {
  return s.live && (s.ended || s.quietMs > s.leaveAfterMs);
}

/**
 * Whether the session counts as closed after `ev`. The SessionEnd hook is instant while the
 * transcript's last lines can still be on their way, so only a new prompt (a resumed session)
 * clears it.
 */
export function endedAfter(ended: boolean, ev: AgentEvent): boolean {
  if (ev.t === 'session_end') return true;
  return ev.t === 'prompt' ? false : ended;
}
