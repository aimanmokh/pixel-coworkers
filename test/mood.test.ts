import { describe, expect, it } from 'vitest';
import { blinking, faceFor, type MoodInput } from '../src/core/mood';

const base: MoodInput = { act: null, waiting: false, failStreak: 0, reaction: null, asleep: false, sessionMs: 0, hour: 14 };

describe('faceFor', () => {
  it('looks focused while really working and thoughtful while thinking', () => {
    expect(faceFor({ ...base, act: 'type' })).toBe('focused');
    expect(faceFor({ ...base, act: 'bash' })).toBe('focused');
    expect(faceFor({ ...base, act: 'think' })).toBe('thinking');
  });

  it('never looks focused while idle', () => {
    expect(faceFor(base)).toBe('neutral');
  });

  it('shows reactions to real events first', () => {
    expect(faceFor({ ...base, act: 'bash', reaction: 'happy' })).toBe('happy');
    expect(faceFor({ ...base, act: 'bash', reaction: 'frustrated' })).toBe('frustrated');
    expect(faceFor({ ...base, reaction: 'surprised' })).toBe('surprised');
  });

  it('gets frustrated after repeated real failures', () => {
    expect(faceFor({ ...base, act: 'type', failStreak: 2 })).toBe('frustrated');
  });

  it('looks tired when idle late at night or after a long session, never while working', () => {
    expect(faceFor({ ...base, hour: 23.5 })).toBe('tired');
    expect(faceFor({ ...base, sessionMs: 3 * 3600_000 })).toBe('tired');
    expect(faceFor({ ...base, act: 'type', hour: 23.5 })).toBe('focused');
  });

  it('yawns only as a real reaction', () => {
    expect(faceFor({ ...base, reaction: 'yawn' })).toBe('yawn');
  });
});

describe('blinking', () => {
  it('blinks briefly and irregularly, never in sync for different people', () => {
    const blinksA: number[] = [];
    const blinksB: number[] = [];
    for (let t = 0; t < 60_000; t += 20) {
      if (blinking('alice', t) && (blinksA.length === 0 || t - blinksA.at(-1)! > 400)) blinksA.push(t);
      if (blinking('bob', t) && (blinksB.length === 0 || t - blinksB.at(-1)! > 400)) blinksB.push(t);
    }
    expect(blinksA.length).toBeGreaterThan(8);
    expect(blinksA.length).toBeLessThan(30);
    const gaps = blinksA.slice(1).map((t, i) => t - blinksA[i]!);
    expect(new Set(gaps.map((g) => Math.round(g / 200))).size).toBeGreaterThan(3);
    expect(blinksA.slice(0, 5)).not.toEqual(blinksB.slice(0, 5));
  });

  it('looks worried while waiting on the user, unless reacting to something', () => {
    const base = { act: 'ask' as const, waiting: true, failStreak: 0, reaction: null, asleep: false, sessionMs: 0, hour: 12 };
    expect(faceFor(base)).toBe('worried');
    expect(faceFor({ ...base, reaction: 'happy' })).toBe('happy');
  });
});
