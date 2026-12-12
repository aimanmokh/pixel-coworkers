import { describe, expect, it } from 'vitest';
import { deskChairBack, doorOpen, hasDeskFinish, rackFrame, terminalFrame } from '../src/web/eng-detail';

describe('Engineering desks', () => {
  it('turns a desk chair to face its desk: back view for the front row, front view for the back row', () => {
    expect(deskChairBack({ x: 4, y: 6, face: 'up' })).toBe(true);
    expect(deskChairBack({ x: 4, y: 3, face: 'down' })).toBe(false);
  });

  it('finishes both halves of a pod alike', () => {
    expect(hasDeskFinish('desk')).toBe(true);
    expect(hasDeskFinish('deskBack')).toBe(true);
    expect(hasDeskFinish('table')).toBe(false);
  });
});

describe('the terminal', () => {
  it('scrolls while a command runs, shows a prompt by day and is switched off at night', () => {
    expect(terminalFrame(true, false)).toBe(2);
    expect(terminalFrame(true, true)).toBe(2);
    expect(terminalFrame(false, false)).toBe(1);
    expect(terminalFrame(false, true)).toBe(0);
  });
});

describe('the server racks', () => {
  it('blink slowly when idle and fast under load, each rack out of step with the next', () => {
    expect(rackFrame(0, { servers: 0, load: false, alarm: false }, 0)).toBe(0);
    expect(rackFrame(1, { servers: 0, load: false, alarm: false }, 0)).toBe(1);
    expect(rackFrame(0, { servers: 0, load: false, alarm: false }, 699)).toBe(0);
    expect(rackFrame(0, { servers: 0, load: false, alarm: false }, 700)).toBe(1);
    expect(rackFrame(0, { servers: 0, load: true, alarm: false }, 200)).toBe(1);
  });

  it('light one activity strip per running dev server, from the first rack', () => {
    const s = { servers: 2, load: false, alarm: false };
    expect([0, 1, 2, 3].map((i) => rackFrame(i, s, 0) >= 4 && rackFrame(i, s, 0) < 8)).toEqual([true, true, false, false]);
  });

  it('flash red on every rack after an API error', () => {
    const s = { servers: 1, load: true, alarm: true };
    expect(rackFrame(2, s, 0)).toBe(8);
    expect(rackFrame(2, s, 300)).toBe(9);
  });
});

describe('the server-room door', () => {
  it('opens for someone stepping through and stays shut otherwise', () => {
    const door = { x: 12, y: 13 };
    expect(doorOpen(door, [])).toBe(false);
    expect(doorOpen(door, [[13.4, 13.5]])).toBe(true);
    expect(doorOpen(door, [[11.3, 13.4]])).toBe(true);
    expect(doorOpen(door, [[14.5, 11]])).toBe(false);
  });
});
