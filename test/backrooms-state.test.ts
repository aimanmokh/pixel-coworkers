import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import { BackroomsTracker, contextPile, type Person } from '../src/web/backrooms-state';

const ev = (e: Record<string, unknown>): AgentEvent => ({ sid: 'a', ts: 0, ...e }) as AgentEvent;
const person = (more: Partial<Person> = {}): Person => ({
  sid: 'a',
  tile: { x: 0, y: 0 },
  seated: false,
  waiting: false,
  act: null,
  arrived: false,
  handedOver: 0,
  failStreak: 0,
  ...more,
});
const nowhere = (): string => '';

describe('the back rooms read the agents', () => {
  it('rings the boss phone while anyone waits on you', () => {
    const t = new BackroomsTracker();
    expect(t.view([person()], 0, nowhere).waiting).toBe(false);
    expect(t.view([person(), person({ sid: 'b', waiting: true })], 0, nowhere).waiting).toBe(true);
  });

  it('lights the check-out desk only while someone is there archiving', () => {
    const t = new BackroomsTracker();
    expect(t.view([person({ act: 'archive', arrived: false })], 0, nowhere).archiveBusy).toBe(false);
    expect(t.view([person({ act: 'archive', arrived: true })], 0, nowhere).archiveBusy).toBe(true);
  });

  it('the boss smiles at a clean report and frowns at one after failures, for a moment', () => {
    const t = new BackroomsTracker();
    expect(t.view([person({ handedOver: 1000 })], 1500, nowhere).bossMood).toBe('happy');
    expect(t.view([person({ handedOver: 1000, failStreak: 2 })], 1500, nowhere).bossMood).toBe('worried');
    expect(t.view([person({ handedOver: 1000 })], 9000, nowhere).bossMood).toBeNull();
    expect(t.view([person()], 1500, nowhere).bossMood).toBeNull();
  });

  it('the boss raises a hand for a moment when you interrupt', () => {
    const t = new BackroomsTracker();
    t.apply(ev({ t: 'interrupt' }), 1000);
    expect(t.view([], 1500, nowhere).bossHand).toBe(true);
    expect(t.view([], 4000, nowhere).bossHand).toBe(false);
  });

  it('piles unfiled boxes by the check-out desk as context fills, and clears them on a compaction', () => {
    const t = new BackroomsTracker();
    t.apply(ev({ t: 'context', used: 180_000, limit: 200_000, known: true }), 0);
    expect(t.view([], 0, nowhere)).toMatchObject({ contextBoxes: 4, contextTeeter: true });
    t.apply(ev({ t: 'compact' }), 0);
    expect(t.view([], 0, nowhere)).toMatchObject({ contextBoxes: 0, contextTeeter: false });
  });

  it('turns a context share into a pile of boxes', () => {
    expect([0, 0.1, 0.25, 0.5, 0.7, 0.86, 1].map((r) => contextPile(r).boxes)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    expect(contextPile(0.84).teeter).toBe(false);
    expect(contextPile(0.85).teeter).toBe(true);
  });

  it('counts books read (web and skill lookups) until that agent gets a new prompt', () => {
    const t = new BackroomsTracker();
    const look = (sid: string, kind: string): AgentEvent => ev({ sid, t: 'tool_start', id: 'x', tool: 'T', kind, label: '', lines: [] });
    t.apply(look('a', 'web'), 0);
    t.apply(look('a', 'skill'), 0);
    t.apply(look('a', 'edit'), 0);
    t.apply(look('b', 'web'), 0);
    expect(t.view([], 0, nowhere).booksRead).toBe(3);
    t.apply(ev({ sid: 'a', t: 'prompt', text: 'next' }), 0);
    expect(t.view([], 0, nowhere).booksRead).toBe(1);
    t.apply(ev({ sid: 'b', t: 'session_end' }), 0);
    expect(t.view([], 0, nowhere).booksRead).toBe(0);
  });

  it('knows which seats are taken and how many are in the library', () => {
    const t = new BackroomsTracker();
    const room = (x: number): string => (x < 10 ? 'Library' : 'Lobby');
    const v = t.view(
      [person({ tile: { x: 2, y: 3 }, seated: true }), person({ tile: { x: 4, y: 3 } }), person({ tile: { x: 12, y: 3 }, seated: true })],
      0,
      room,
    );
    expect([...v.litSeats].sort()).toEqual(['12,3', '2,3']);
    expect(v.libraryCrowd).toBe(2);
  });
});
