import { describe, expect, it } from 'vitest';
import { placeTalkBox, type Area } from '../src/web/talk-place';
import { forgetDraft, keepDraft, openFor, talkHeading, talkLetGo, typeInto } from '../src/web/talk-box';

const AREA: Area = { left: 0, top: 50, right: 1100, bottom: 900 };
const SIZE = { w: 320, h: 120 };
const inside = (p: { left: number; top: number }, a: Area): boolean => p.left >= a.left && p.top >= a.top && p.left + SIZE.w <= a.right && p.top + SIZE.h <= a.bottom;
const covers = (p: { left: number; top: number }, x: number, y: number): boolean => x >= p.left && x <= p.left + SIZE.w && y >= p.top && y <= p.top + SIZE.h;

describe('where the talk box goes', () => {
  it('sits beside the agent, on the side away from the boss, covering neither of them', () => {
    const head = { x: 500, y: 400 };
    const boss = { x: 470, y: 415 };
    const p = placeTalkBox(head, boss, SIZE, AREA);
    expect(p.side).toBe('right');
    expect(covers(p, head.x, head.y)).toBe(false);
    expect(covers(p, boss.x, boss.y)).toBe(false);
    expect(covers(p, boss.x, boss.y - 20)).toBe(false);
    expect(placeTalkBox(head, { x: 530, y: 415 }, SIZE, AREA).side).toBe('left');
  });

  it('takes the other side when the preferred one has no room', () => {
    const p = placeTalkBox({ x: 900, y: 400 }, { x: 870, y: 410 }, SIZE, AREA);
    expect(p.side).toBe('left');
    expect(inside(p, AREA)).toBe(true);
  });

  it('points its tail at the agent', () => {
    const p = placeTalkBox({ x: 500, y: 400 }, { x: 470, y: 415 }, SIZE, AREA);
    expect(p.top + p.tail).toBe(400);
  });

  it('stays inside the view, even for an agent at its very edge or past it', () => {
    for (const head of [{ x: 5, y: 60 }, { x: 1095, y: 890 }, { x: 1300, y: 400 }, { x: -200, y: 1200 }]) {
      const p = placeTalkBox(head, null, SIZE, AREA);
      expect(inside(p, AREA)).toBe(true);
      expect(p.tail).toBeGreaterThan(0);
    }
  });
});

describe('when the agent walks off', () => {
  const boss = { x: 100, y: 100 };
  it('lets go past about three tiles, or once the agent is off the screen', () => {
    expect(talkLetGo({ x: 100 + 16 * 2, y: 100 }, boss, true)).toBe(false);
    expect(talkLetGo({ x: 100 + 16 * 3.5, y: 100 }, boss, true)).toBe(true);
    expect(talkLetGo({ x: 110, y: 100 }, boss, false)).toBe(true);
    expect(talkLetGo({ x: 110, y: 100 }, null, true)).toBe(true);
  });

  it('keeps what was typed as a draft for that agent and restores it on reopening', () => {
    const who = { sid: 's1', firstName: () => 'Haris', displayName: () => 'landing-page' };
    const typed = typeInto(openFor(who, 'copy-local', new Map()), 'check the hero copy');
    const drafts = keepDraft(new Map(), typed);
    expect(openFor(who, 'copy-local', drafts).text).toBe('check the hero copy');
    expect(openFor({ ...who, sid: 's2' }, 'copy-local', drafts).text).toBe('');
    expect(keepDraft(drafts, typeInto(typed, '   ')).has('s1')).toBe(false);
    expect(forgetDraft(drafts, 's1').has('s1')).toBe(false);
    expect(drafts.get('s1')).toBe('check the hero copy');
  });
});

describe('the talk box header', () => {
  it("names the agent the way the roster does, not the project", () => {
    const who = { sid: 's1', firstName: () => 'Haris', displayName: () => 'landing-page' };
    expect(talkHeading(openFor(who, 'send', new Map()))).toBe('You → Haris');
  });
});
