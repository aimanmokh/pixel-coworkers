import { describe, expect, it } from 'vitest';
import {
  admitVoice,
  audible,
  CATEGORIES,
  coolEnough,
  DEFAULT_MIX,
  DUCK,
  duckLevel,
  markPlayed,
  masterTarget,
  MAX_VOICES,
  parseMix,
  withLevel,
  type Voice,
} from '../src/web/audio/mix-rules';

const voice = (key: number, endsAt: number, status = false): Voice => ({ key, id: `s${key}`, endsAt, status });

describe('mixer settings', () => {
  it('has the five categories with the planned default levels', () => {
    expect(CATEGORIES).toEqual(['status', 'office', 'breaks', 'street', 'ambience']);
    expect(DEFAULT_MIX.levels).toEqual({ status: 0.7, office: 0.5, breaks: 0.45, street: 0.4, ambience: 0.35 });
    expect(DEFAULT_MIX.importantOnly).toBe(false);
  });

  it('reads saved settings, clamping levels and ignoring junk', () => {
    expect(parseMix(null)).toEqual(DEFAULT_MIX);
    expect(parseMix('not json')).toEqual(DEFAULT_MIX);
    const mix = parseMix(JSON.stringify({ master: 2, levels: { office: 0.1, street: 'loud', bogus: 1 }, importantOnly: true }));
    expect(mix.master).toBe(1);
    expect(mix.levels.office).toBe(0.1);
    expect(mix.levels.street).toBe(DEFAULT_MIX.levels.street);
    expect(mix.importantOnly).toBe(true);
    expect('bogus' in mix.levels).toBe(false);
  });

  it('changes one level without touching the original', () => {
    const next = withLevel(DEFAULT_MIX, 'office', 0.9);
    expect(next.levels.office).toBe(0.9);
    expect(DEFAULT_MIX.levels.office).toBe(0.5);
    expect(withLevel(DEFAULT_MIX, 'master', -1).master).toBe(0);
  });

  it('keeps only status cues in important-only and stream-safe modes', () => {
    expect(audible('office', { importantOnly: false, streamSafe: false })).toBe(true);
    expect(audible('office', { importantOnly: true, streamSafe: false })).toBe(false);
    expect(audible('ambience', { importantOnly: false, streamSafe: true })).toBe(false);
    expect(audible('status', { importantOnly: true, streamSafe: true })).toBe(true);
  });

  it('silences the master while the tab is hidden', () => {
    expect(masterTarget(DEFAULT_MIX, false)).toBe(DEFAULT_MIX.master);
    expect(masterTarget(DEFAULT_MIX, true)).toBe(0);
  });
});

describe('cooldowns', () => {
  it('lets a sound play again only after its cooldown', () => {
    const played = markPlayed(new Map(), 'bell', 1000);
    expect(coolEnough(new Map(), 'bell', 0, 5000)).toBe(true);
    expect(coolEnough(played, 'bell', 5999, 5000)).toBe(false);
    expect(coolEnough(played, 'bell', 6000, 5000)).toBe(true);
    expect(coolEnough(played, 'other', 1001, 5000)).toBe(true);
  });

  it('returns a new map instead of changing the old one', () => {
    const before = new Map<string, number>();
    const after = markPlayed(before, 'bell', 1);
    expect(before.size).toBe(0);
    expect(after.get('bell')).toBe(1);
  });
});

describe('voice cap', () => {
  it(`admits up to ${MAX_VOICES} one-shots at once`, () => {
    let active: readonly Voice[] = [];
    for (let i = 0; i < MAX_VOICES; i++) {
      const r = admitVoice(active, 0, voice(i, 1000));
      expect(r.admitted).toBe(true);
      active = r.active;
    }
    const full = admitVoice(active, 0, voice(99, 1000));
    expect(full.admitted).toBe(false);
    expect(full.active).toHaveLength(MAX_VOICES);
  });

  it('forgets voices that have finished', () => {
    const active = Array.from({ length: MAX_VOICES }, (_, i) => voice(i, 500));
    const r = admitVoice(active, 600, voice(7, 1000));
    expect(r.admitted).toBe(true);
    expect(r.active.map((v) => v.key)).toEqual([7]);
  });

  it('lets a status cue push out the oldest world sound when full', () => {
    const active = Array.from({ length: MAX_VOICES }, (_, i) => voice(i, 1000));
    const r = admitVoice(active, 0, voice(50, 1000, true));
    expect(r.admitted).toBe(true);
    expect(r.evicted?.key).toBe(0);
    expect(r.active).toHaveLength(MAX_VOICES);
  });

  it('drops a status cue only when every voice is already a status cue', () => {
    const active = Array.from({ length: MAX_VOICES }, (_, i) => voice(i, 1000, true));
    expect(admitVoice(active, 0, voice(50, 1000, true)).admitted).toBe(false);
  });
});

describe('ducking envelope', () => {
  it('dips to the duck depth, holds, then comes back to full', () => {
    expect(duckLevel(-1)).toBe(1);
    expect(duckLevel(0)).toBe(1);
    expect(duckLevel(DUCK.attackMs)).toBeCloseTo(DUCK.depth);
    expect(duckLevel(DUCK.attackMs + DUCK.holdMs)).toBeCloseTo(DUCK.depth);
    const mid = duckLevel(DUCK.attackMs + DUCK.holdMs + DUCK.releaseMs / 2);
    expect(mid).toBeGreaterThan(DUCK.depth);
    expect(mid).toBeLessThan(1);
    expect(duckLevel(DUCK.attackMs + DUCK.holdMs + DUCK.releaseMs)).toBe(1);
    expect(duckLevel(1e9)).toBe(1);
  });
});
