import { describe, expect, it } from 'vitest';
import type { Act, StationId } from '../src/core/director';
import type { SlotStation } from '../src/core/office';
import { BREAKS, coffeeCooldownMs, pickBreak, routeFor, terraceOpen, thinkSecs, type BreakContext } from '../src/core/routes';

const all = (): boolean => true;
const intent = (act: Act, station: StationId, label = ''): { act: Act; station: StationId; label: string } => ({ act, station, label });

describe('work routes', () => {
  it('sends tests to the status board, builds and servers to the server room, other shell work to the terminal', () => {
    expect(routeFor(intent('bash', 'terminal', 'npx vitest run'), 0, all)).toBe('board');
    expect(routeFor(intent('bash', 'terminal', 'npm run build'), 0, all)).toBe('racks');
    expect(routeFor(intent('bash', 'terminal', 'ls -la'), 0, all)).toBe('terminal');
  });

  it('takes turns between the file cabinet and the library bookcases for reading', () => {
    expect(routeFor(intent('read', 'cabinet'), 0, all)).toBe('cabinet');
    expect(routeFor(intent('read', 'cabinet'), 1, all)).toBe('books');
  });

  it('goes where a place is free, or the line is shortest, rather than queueing at its turn', () => {
    const kioskBusy = (st: SlotStation): number => (st === 'kiosk' ? 1 : 0);
    expect(routeFor(intent('browse', 'shelf'), 0, all, kioskBusy)).toBe('shelf');
    expect(routeFor(intent('browse', 'shelf'), 1, all, kioskBusy)).toBe('shelf');
    const lines = (st: SlotStation): number => (st === 'kiosk' ? 3 : 2);
    expect(routeFor(intent('browse', 'shelf'), 0, all, lines)).toBe('shelf');
    const even = (): number => 2;
    expect(routeFor(intent('browse', 'shelf'), 0, all, even)).toBe('kiosk');
    expect(routeFor(intent('browse', 'shelf'), 1, all, even)).toBe('shelf');
  });

  it('carries compaction to the filing rows and design between the studio pieces', () => {
    expect(routeFor(intent('archive', 'archive'), 0, all)).toBe('filing');
    expect(new Set([0, 1, 2].map((n) => routeFor(intent('design', 'studio'), n, all)))).toEqual(new Set(['studio', 'drawing', 'swatches']));
  });

  it('briefs hires in the boardroom or the huddle pod', () => {
    expect(routeFor(intent('delegate', 'here'), 0, all)).toBe('brief');
    expect(routeFor(intent('delegate', 'here'), 1, all)).toBe('huddle');
  });

  it('keeps a message from a peer at the desk', () => {
    expect(routeFor(intent('mail', 'here', '✉ message'), 0, all)).toBe('here');
    expect(routeFor(intent('mail', 'mail'), 1, all)).toBe('sorting');
  });

  it('sends long thoughts to the water cooler, very long ones to the reading nook, short ones nowhere', () => {
    expect(thinkSecs('thought for 14s')).toBe(14);
    expect(routeFor(intent('think', 'here', 'thought for 4s'), 0, all)).toBe('here');
    expect(routeFor(intent('think', 'here', 'thought for 14s'), 0, all)).toBe('cooler');
    expect(routeFor(intent('think', 'here', 'thought for 40s'), 0, all)).toBe('nook');
  });

  it('falls back to the director station when the floor lacks the furniture', () => {
    const none = (s: SlotStation): boolean => s === 'cabinet';
    expect(routeFor(intent('read', 'cabinet'), 1, none)).toBe('cabinet');
    expect(routeFor(intent('archive', 'archive'), 0, () => false)).toBe('archive');
  });
});

const ctx = (o: Partial<BreakContext> = {}): BreakContext => ({ hour: 10, weather: 'clear', afterCompact: false, tired: false, partner: true, free: all, ...o });
const picks = (c: BreakContext): Set<string> => new Set(Array.from({ length: 200 }, (_, i) => pickBreak(c, i / 200)?.name ?? 'none'));

describe('break choice', () => {
  it('never picks the terrace in rain or at night', () => {
    expect(picks(ctx({ weather: 'rain' })).has('terrace')).toBe(false);
    expect(picks(ctx({ hour: 22 })).has('terrace')).toBe(false);
    expect(terraceOpen({ hour: 10, weather: 'clear' })).toBe(true);
    expect(picks(ctx()).has('terrace')).toBe(true);
  });

  it('fills the canteen at real lunchtime', () => {
    const lunch = Array.from({ length: 100 }, (_, i) => pickBreak(ctx({ hour: 12.5 }), i / 100)?.name).filter((n) => n === 'lunch');
    expect(lunch.length).toBeGreaterThan(50);
    expect(picks(ctx({ hour: 10 })).has('lunch')).toBe(false);
  });

  it('makes the next break a vending-machine snack after a compaction', () => {
    const runs = Array.from({ length: 100 }, (_, i) => pickBreak(ctx({ afterCompact: true }), i / 100)?.name).filter((n) => n === 'snack run');
    expect(runs.length).toBeGreaterThan(50);
  });

  it('only offers ping-pong with a partner', () => {
    expect(picks(ctx({ partner: false })).has('ping-pong')).toBe(false);
    expect(picks(ctx({ partner: true })).has('ping-pong')).toBe(true);
  });

  it('skips stations that are full, and gives up when everything is', () => {
    expect(picks(ctx({ free: (s) => s !== 'tv' })).has('tv')).toBe(false);
    expect(pickBreak(ctx({ free: () => false }), 0.5)).toBeNull();
  });

  it('uses the whole game lounge in the afternoon slump', () => {
    const p = picks(ctx({ hour: 15 }));
    for (const n of ['ping-pong', 'arcade', 'tv', 'beanbag']) expect(p.has(n), n).toBe(true);
  });

  it('sends a worn-out agent (context nearly full) to the beanbags more often', () => {
    const count = (tired: boolean): number => Array.from({ length: 200 }, (_, i) => pickBreak(ctx({ tired }), i / 200)?.name).filter((n) => n === 'beanbag').length;
    expect(count(true)).toBeGreaterThan(count(false) * 2);
  });

  it('gives every option a positive weight at some hour', () => {
    for (const b of BREAKS) {
      const best = Math.max(...[3, 10, 12.5, 15, 21].map((hour) => b.weight(ctx({ hour, afterCompact: true, tired: true }))));
      expect(best, b.name).toBeGreaterThan(0);
    }
  });

  it('brings coffee round sooner in the morning', () => {
    expect(coffeeCooldownMs(60_000, 9)).toBe(30_000);
    expect(coffeeCooldownMs(60_000, 15)).toBe(60_000);
  });
});

describe('personal habits', () => {
  it('picks a favourite break more often', () => {
    const count = (favourite?: string): number =>
      Array.from({ length: 300 }, (_, i) => pickBreak(ctx({ favourite }), i / 300)?.name).filter((n) => n === 'arcade').length;
    expect(count('arcade')).toBeGreaterThan(count() * 1.8);
  });
});
