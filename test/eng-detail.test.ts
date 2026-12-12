import { describe, expect, it } from 'vitest';
import { deskChairBack, hasDeskFinish, terminalFrame } from '../src/web/eng-detail';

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
