import { beforeEach, describe, expect, it } from 'vitest';
import { AudioEngine, type SoundDef } from '../src/web/audio/engine';
import { DEFAULT_MIX, MAX_VOICES, withLevel } from '../src/web/audio/mix-rules';
import type { AudioView } from '../src/web/audio/spatial';
import { tone } from '../src/web/audio/synth-kit';
import { installFakeAudio, type FakeAudioContext, type FakeGain } from './helpers/fake-audio';

const view: AudioView = { scale: 4, fitScale: 2, width: 1000, height: 600, ox: -500, oy: -300, project: (x, y) => [x, y] };
const here = { x: 250, y: 150 };

const beep = (over: Partial<SoundDef> = {}): SoundDef => ({
  category: 'office',
  placement: 'world',
  cooldownMs: 1000,
  important: false,
  play: (k, at) => tone(k, { freq: 800, at, len: 0.2, vol: 0.05 }),
  ...over,
});

const DEFS: Record<string, SoundDef> = {
  click: beep(),
  ding: beep({ category: 'status', placement: 'status', important: true }),
  hum: { category: 'ambience', placement: 'bed', cooldownMs: 0, important: false, loop: (k) => (tone(k, { freq: 60, at: 0, len: 9, vol: 0.01 }), () => undefined) },
};

let made: FakeAudioContext[];
let engine: AudioEngine;
beforeEach(() => {
  made = installFakeAudio();
  engine = new AudioEngine((id) => DEFS[id] ?? DEFS[id.replace(/\d+$/, '')]);
});

describe('audio engine', () => {
  it('stays silent until turned on', () => {
    expect(engine.play('click', here, view, 0)).toBe('off');
    expect(made).toHaveLength(0);
  });

  it('plays a world sound in view and honours its cooldown', () => {
    engine.setEnabled(true);
    expect(engine.play('click', here, view, 0)).toBe('played');
    expect(engine.play('click', here, view, 500)).toBe('cooldown');
    expect(engine.play('click', here, view, 1500)).toBe('played');
    expect(engine.trace(1500).counts.played).toBe(2);
  });

  it('skips world sounds out of view, never status cues', () => {
    engine.setEnabled(true);
    expect(engine.play('click', { x: 5000, y: 150 }, view, 0)).toBe('unseen');
    expect(engine.play('ding', { x: 5000, y: 150 }, view, 0)).toBe('played');
  });

  it('keeps only status cues in important-only mode and in stream-safe', () => {
    engine.setEnabled(true);
    engine.setMix({ ...DEFAULT_MIX, importantOnly: true });
    expect(engine.play('click', here, view, 0)).toBe('muted');
    expect(engine.play('ding', here, view, 0)).toBe('played');
    engine.setMix(DEFAULT_MIX);
    engine.setStreamSafe(true);
    expect(engine.play('click', here, view, 5000)).toBe('muted');
    expect(engine.trace(0).buses.office).toBe(0);
  });

  it('caps one-shots at six at once', () => {
    engine.setEnabled(true);
    const results = Array.from({ length: MAX_VOICES + 2 }, (_, i) => engine.play(`click${i}`, here, view, 0));
    expect(results.filter((r) => r === 'played')).toHaveLength(MAX_VOICES);
    expect(results.at(-1)).toBe('cap');
  });

  it('ducks everything but status under an important cue', () => {
    engine.setEnabled(true);
    engine.play('ding', here, view, 1000);
    expect(engine.trace(1100).duck).toBeCloseTo(0.35);
    expect(engine.trace(10_000).duck).toBe(1);
  });

  it('mutes and sleeps while the tab is hidden', () => {
    engine.setEnabled(true);
    engine.setHidden(true);
    expect(engine.trace(0).master).toBe(0);
    expect(made[0]!.state).toBe('suspended');
    expect(engine.play('ding', here, view, 0)).toBe('muted');
    engine.setHidden(false);
    expect(engine.trace(0).master).toBe(DEFAULT_MIX.master);
  });

  it('follows the category sliders', () => {
    engine.setEnabled(true);
    engine.setMix(withLevel(DEFAULT_MIX, 'street', 0.1));
    expect(engine.trace(0).buses.street).toBe(0.1);
  });

  it('starts a bed only when it is wanted and stops it when sound is turned off', () => {
    engine.setEnabled(true);
    engine.bed('hum', 0, null, view);
    expect(engine.trace(0).beds.size).toBe(0);
    engine.bed('hum', 0.5, null, view);
    expect(engine.trace(0).beds.get('hum')).toBe(0.5);
    const gains = made[0]!.nodes.filter((n): n is FakeGain => n.kind === 'gain');
    engine.setEnabled(false);
    expect(engine.trace(0).beds.size).toBe(0);
    expect(gains.some((g) => g.disconnected)).toBe(true);
  });
});
