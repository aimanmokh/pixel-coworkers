import { describe, expect, it } from 'vitest';
import { idleGlance, pickGaze, type GazeInput } from '../src/web/anime-life/gaze';

const NOBODY: GazeInput = { body: 0, base: 0, rooted: false, walking: false, asleep: false, talkedTo: null, partner: null, viewer: false, watched: null, idle: 0 };

describe('who a head turns to', () => {
  it('follows the order: the boss talking, partner, whoever caught the eye, then a quiet glance', () => {
    const full: GazeInput = { ...NOBODY, talkedTo: 10, partner: 30, watched: 40, idle: 50 };
    expect(pickGaze(full).turn).toBe(10);
    expect(pickGaze({ ...full, talkedTo: null }).turn).toBe(30);
    expect(pickGaze({ ...full, talkedTo: null, partner: null }).turn).toBe(40);
    expect(pickGaze({ ...NOBODY, idle: 50 }).turn).toBe(50);
    expect(pickGaze(NOBODY)).toMatchObject({ turn: 0, body: null });
  });

  it('looks at the viewer when they need you, unless the boss is there', () => {
    expect(pickGaze({ ...NOBODY, body: 45, viewer: true }).turn).toBe(-45);
    expect(pickGaze({ ...NOBODY, body: 45, viewer: true, talkedTo: 60 }).turn).toBe(15);
  });

  it('never turns the head past 85 degrees, the short way', () => {
    expect(pickGaze({ ...NOBODY, body: 350, partner: 20 }).turn).toBe(30);
    expect(pickGaze({ ...NOBODY, rooted: true, partner: 100 }).turn).toBe(85);
    expect(pickGaze({ ...NOBODY, rooted: true, partner: 260 }).turn).toBe(-85);
  });

  it('does not see someone right behind, unless spoken to', () => {
    expect(pickGaze({ ...NOBODY, rooted: true, watched: 180 }).turn).toBe(0);
    expect(Math.abs(pickGaze({ ...NOBODY, rooted: true, talkedTo: 179 }).turn)).toBe(85);
  });

  it('a standing person turns the body to talk; someone seated or walking does not', () => {
    expect(pickGaze({ ...NOBODY, partner: 120 }).body).toBe(120);
    expect(pickGaze({ ...NOBODY, partner: 30 }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, rooted: true }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, walking: true }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, watched: 80 }).body).toBeNull();
    expect(pickGaze({ ...NOBODY, partner: 120, body: 118 }).body).toBe(120);
  });

  it('someone asleep looks at nobody', () => {
    expect(pickGaze({ ...NOBODY, asleep: true, talkedTo: 60, idle: 30 })).toMatchObject({ turn: 0, body: null });
  });
});

describe('a quiet glance around', () => {
  const share = (busy: boolean): number => Array.from({ length: 600 }, (_, i) => idleGlance('sid', i * 200, busy)).filter((a) => a !== 0).length / 600;
  it('happens now and then, less when busy', () => {
    expect(share(false)).toBeGreaterThan(0.05);
    expect(share(false)).toBeLessThan(0.3);
    expect(share(true)).toBeLessThan(share(false));
  });
  it('is each person on their own time', () => {
    const line = (sid: string): number[] => Array.from({ length: 200 }, (_, i) => idleGlance(sid, i * 200, false));
    expect(line('a')).not.toEqual(line('b'));
  });
});
