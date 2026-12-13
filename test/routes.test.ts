import { describe, expect, it } from 'vitest';
import type { Act, StationId } from '../src/core/director';
import type { SlotStation } from '../src/core/office';
import { atCrowdCap, BREAKS, coffeeCooldownMs, pickBreak, routeFor, STATION_CROWD_CAP, terraceOpen, thinkSecs, type BreakContext } from '../src/core/routes';

const all = (): boolean => true;
const intent = (act: Act, station: StationId, label = ''): { act: Act; station: StationId; label: string } => ({ act, station, label });

describe('work routes', () => {
  it('sends real tests and builds to the build board or the terminal beside it, servers to the server room, plain shell work to the desk', () => {
    expect(['board', 'terminal']).toContain(routeFor(intent('bash', 'desk', '$ npx vitest run'), 0, all));
    expect(['board', 'terminal']).toContain(routeFor(intent('bash', 'desk', '$ npm run build'), 1, all));
    expect(new Set([0, 1].map((n) => routeFor(intent('bash', 'desk', '$ cd web && npm test'), n, all)))).toEqual(new Set(['board', 'terminal']));
    expect(routeFor(intent('bash', 'desk', '$ docker compose up'), 0, all)).toBe('racks');
    for (const cmd of ['$ ls -la', '$ git status', '$ git log --grep test', '$ cd tests', '$ cat build.log']) {
      expect(routeFor(intent('bash', 'desk', cmd), 0, all), cmd).toBe('desk');
    }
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

describe('crowd cap at the whiteboard and the build terminal', () => {
  it('caps each of those stations at two people, and no other station', () => {
    expect(STATION_CROWD_CAP).toBe(2);
    expect(atCrowdCap('board', 1)).toBe(false);
    expect(atCrowdCap('board', 2)).toBe(true);
    expect(atCrowdCap('terminal', 2)).toBe(true);
    expect(atCrowdCap('cabinet', 9)).toBe(false);
  });

  it('skips a full station for the other build-check spot', () => {
    const boardFull = (s: SlotStation): boolean => s === 'board';
    for (const turn of [0, 1, 2]) expect(routeFor(intent('bash', 'desk', '$ npm test'), turn, all, undefined, boardFull)).toBe('terminal');
  });

  it('keeps them at their own desk when every build-check spot is full', () => {
    const full = (s: SlotStation): boolean => s === 'board' || s === 'terminal';
    expect(routeFor(intent('bash', 'desk', '$ npm test'), 0, all, undefined, full)).toBe('desk');
  });

  it('keeps a planner at their desk when the whiteboard is full', () => {
    const full = (s: SlotStation): boolean => s === 'board';
    expect(routeFor(intent('plan', 'board', 'todo list'), 0, all)).toBe('board');
    expect(routeFor(intent('plan', 'board', 'todo list'), 0, all, undefined, full)).toBe('desk');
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
