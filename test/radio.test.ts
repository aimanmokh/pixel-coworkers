import { describe, expect, it } from 'vitest';
import { composeSong, hz, moodAt, SCALES, songCode, songLabel, songSeed } from '../src/web/radio';

describe('office radio', () => {
  it('composes the same song from the same seed', () => {
    expect(composeSong(42, 'day')).toEqual(composeSong(42, 'day'));
    expect(composeSong(42, 'day')).not.toEqual(composeSong(43, 'day'));
  });

  it('writes 4 bars of 8 steps, a bass note on every bar start, hats on the off-beats', () => {
    const song = composeSong(7, 'day');
    expect(song.steps).toHaveLength(32);
    for (let bar = 0; bar < 4; bar++) expect(song.steps[bar * 8]!.bass).not.toBeNull();
    expect(song.steps.filter((s, i) => i % 2 === 1).every((s) => s.hat)).toBe(true);
  });

  it('keeps every lead note in the mood scale', () => {
    for (const mood of ['day', 'night'] as const) {
      const { root, steps } = composeSong(99, mood);
      for (const s of steps) {
        if (s.lead === null) continue;
        expect(SCALES[mood]).toContain((((s.lead - root) % 12) + 12) % 12);
      }
    }
  });

  it('is livelier by day than at night', () => {
    expect(composeSong(1, 'day').bpm).toBeGreaterThan(composeSong(1, 'night').bpm);
  });

  it('changes song every three hours, same for everyone at the same time', () => {
    const a = songSeed(new Date(2026, 11, 12, 9, 5));
    expect(songSeed(new Date(2026, 11, 12, 11, 59))).toBe(a);
    expect(songSeed(new Date(2026, 11, 12, 12, 0))).not.toBe(a);
    expect(songCode(a)).toMatch(/^[0-9A-Z]{4,}$/);
  });

  it('picks the mood from the hour and labels the song without side effects', () => {
    expect(moodAt(new Date(2026, 11, 12, 10, 0))).toBe('day');
    expect(moodAt(new Date(2026, 11, 12, 22, 0))).toBe('night');
    const d = new Date(2026, 11, 12, 22, 0);
    expect(songLabel(d)).toBe(`song ${songCode(songSeed(d))} · night`);
  });

  it('numbers days by calendar date, so a clock change never repeats or skips one', () => {
    expect(songSeed(new Date(2026, 2, 30, 1)) - songSeed(new Date(2026, 2, 29, 1))).toBe(8);
    expect(songSeed(new Date(2026, 9, 26, 1)) - songSeed(new Date(2026, 9, 25, 1))).toBe(8);
  });

  it('converts MIDI notes to frequencies', () => {
    expect(hz(69)).toBeCloseTo(440);
    expect(hz(57)).toBeCloseTo(220);
  });
});
