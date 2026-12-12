import { describe, expect, it } from 'vitest';
import { BuildFlash, MeetingMemory, tvMode } from '../src/web/meeting-life';

const base = { inUse: true, seated: 0, meeting: true, todos: 0, flash: null, now: 10_000 } as const;

describe('the boardroom TV', () => {
  it('is off while nobody is in the room', () => {
    expect(tvMode({ ...base, inUse: false, seated: 0, todos: 5 })).toBe('off');
  });

  it('shows its idle picture when someone is in', () => {
    expect(tvMode({ ...base, seated: 1, todos: 3 })).toBe('on');
  });

  it('puts the plan up once a meeting sits down (two or more seated) and there is a plan', () => {
    expect(tvMode({ ...base, seated: 2, todos: 3 })).toBe('plan');
    expect(tvMode({ ...base, seated: 2, todos: 0 })).toBe('on');
  });

  it('never shows the plan on a TV outside a meeting room', () => {
    expect(tvMode({ ...base, meeting: false, seated: 4, todos: 3 })).toBe('on');
  });

  it('flashes a test result over everything for a few seconds while the room is in use', () => {
    expect(tvMode({ ...base, seated: 3, todos: 3, flash: 'fail' })).toBe('fail');
    expect(tvMode({ ...base, inUse: false, flash: 'pass' })).toBe('off');
  });
});

describe('build flashes', () => {
  it('reports a pass or fail for four seconds after the build lands, and nothing for a running build', () => {
    const f = new BuildFlash();
    expect(f.at('none', 0)).toBeNull();
    expect(f.at('running', 1_000)).toBeNull();
    expect(f.at('pass', 2_000)).toBe('pass');
    expect(f.at('pass', 5_900)).toBe('pass');
    expect(f.at('pass', 6_100)).toBeNull();
    expect(f.at('fail', 7_000)).toBe('fail');
  });

  it('does not flash the state it started in', () => {
    const f = new BuildFlash();
    expect(f.at('pass', 0)).toBeNull();
  });
});

describe('a meeting leaves traces', () => {
  it('leaves a chair pushed out after its sitter gets up, until the room empties', () => {
    const m = new MeetingMemory();
    m.update(0, new Set(['32,19', '33,22']), true);
    m.update(5_000, new Set(['33,22']), true);
    expect(m.askew('32,19', 6_000)).toBe(true);
    expect(m.askew('33,22', 6_000)).toBe(false);
    m.update(7_000, new Set(), false);
    expect(m.askew('32,19', 8_000)).toBe(false);
  });

  it('tucks a pushed-out chair back in after a while even if the meeting goes on', () => {
    const m = new MeetingMemory();
    m.update(0, new Set(['32,19']), true);
    m.update(1_000, new Set(), true);
    expect(m.askew('32,19', 1_000 + MeetingMemory.ASKEW_MS + 1)).toBe(false);
  });

  it('drains the carafe over a long meeting and refills it between meetings', () => {
    const m = new MeetingMemory();
    expect(m.carafeLevel(0)).toBe(1);
    m.update(0, new Set(['32,19']), true);
    const early = m.carafeLevel(60_000);
    const late = m.carafeLevel(30 * 60_000);
    expect(early).toBeLessThan(1);
    expect(late).toBeLessThan(early);
    expect(late).toBeGreaterThanOrEqual(0.2);
    m.update(30 * 60_000, new Set(), false);
    expect(m.carafeLevel(31 * 60_000)).toBe(1);
  });
});
