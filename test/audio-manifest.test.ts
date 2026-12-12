import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BED_IDS, ONE_SHOT_IDS, SOUND_IDS, SOUNDS, STATUS_IDS } from '../src/web/audio/manifest';
import { CATEGORIES } from '../src/web/audio/mix-rules';
import { SampleBank, sampleFor } from '../src/web/audio/samples';
import { soundLookup } from '../src/web/audio/sound-bank';
import { synthFor } from '../src/web/audio/synth';
import type { Kit } from '../src/web/audio/synth-kit';
import { FakeAudioContext, FakeNode, type FakeGain } from './helpers/fake-audio';

function kit(): { k: Kit; ctx: FakeAudioContext } {
  const ctx = new FakeAudioContext();
  const k = { ctx, out: ctx.createGain(), noise: ctx.createBuffer(1, 8000, 8000) } as unknown as Kit;
  return { k, ctx };
}

/** The loudest gain any node of the sound reaches (its envelopes and levels; not the depth of a wobble feeding a param). */
const peak = (ctx: FakeAudioContext, out: unknown): number =>
  Math.max(0, ...ctx.nodes.filter((n): n is FakeGain => n.kind === 'gain' && n !== out && n.outputs.every((o) => o instanceof FakeNode)).map((g) => g.gain.peak));

describe('sound manifest', () => {
  it('lists every sound once, with a category and a synth fallback', () => {
    expect(new Set(SOUND_IDS).size).toBe(STATUS_IDS.length + ONE_SHOT_IDS.length + BED_IDS.length);
    for (const id of SOUND_IDS) {
      expect(CATEGORIES, id).toContain(SOUNDS[id].category);
      const synth = synthFor(id);
      expect('play' in synth ? typeof synth.play : typeof synth.loop, id).toBe('function');
      expect(SOUNDS[id].trigger.length, id).toBeGreaterThan(3);
    }
  });

  it('puts status cues in Status, beds in Ambience', () => {
    for (const id of STATUS_IDS) expect(SOUNDS[id]).toMatchObject({ category: 'status', kind: 'cue' });
    for (const id of BED_IDS) expect(SOUNDS[id]).toMatchObject({ category: 'ambience', kind: 'bed' });
  });

  it('names the intended recording for every sound SOUND.md sources from Freesound', () => {
    const plan = readFileSync('docs/SOUND.md', 'utf8');
    const ids = [...plan.matchAll(/\b(\d{6})\b/g)].map((m) => m[1]!);
    const named = SOUND_IDS.map((id) => SOUNDS[id].recording ?? '').join(' ');
    for (const fs of ids) expect(named, `Freesound ${fs}`).toContain(fs);
  });

  it('makes only the important cues duck the rest', () => {
    const important = SOUND_IDS.filter((id) => SOUNDS[id].important);
    expect(important.sort()).toEqual(['api-error', 'celebrate', 'fail', 'needs-you']);
  });
});

describe('recording slots', () => {
  it('uses a file named after the sound, preferring compact formats', () => {
    expect(sampleFor('typing', [])).toBeNull();
    expect(sampleFor('typing', ['typing.wav', 'typing.ogg'])).toBe('audio/typing.ogg');
    expect(sampleFor('room-tone', ['Room-Tone.OPUS'])).toBe('audio/Room-Tone.OPUS');
    expect(sampleFor('typing', ['typing-old.ogg'])).toBeNull();
  });

  it('loads a recording that exists, and keeps the synth when one will not decode', async () => {
    const decoded = { duration: 0.5 } as AudioBuffer;
    const ctx = { decodeAudioData: (b: ArrayBuffer) => (b.byteLength > 0 ? Promise.resolve(decoded) : Promise.reject(new Error('bad'))) } as unknown as BaseAudioContext;
    const realFetch = globalThis.fetch;
    globalThis.fetch = ((url: string) => Promise.resolve(new Response(url.includes('broken') ? new ArrayBuffer(0) : new ArrayBuffer(8)))) as typeof fetch;
    try {
      const bank = new SampleBank((id) => (id === 'none' ? null : `audio/${id}.ogg`));
      bank.preload(['typing', 'broken', 'none'], ctx);
      await new Promise((r) => setTimeout(r, 10));
      expect(bank.get('typing', ctx)).toBe(decoded);
      expect(bank.get('broken', ctx)).toBeNull();
      expect(bank.get('none', ctx)).toBeNull();
      expect(bank.loaded()).toBe(1);
      expect(bank.failures).toBe(1);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('plays the synth while no recording exists', () => {
    const lookup = soundLookup(new SampleBank(() => null));
    const { k, ctx } = kit();
    const end = lookup('pass')!.play!(k, 0);
    expect(end).toBeGreaterThan(0);
    expect(ctx.nodes.some((n) => n.kind === 'osc')).toBe(true);
    expect(lookup('no-such-sound')).toBeUndefined();
  });
});

describe('synthesised sounds', () => {
  it('keeps every one-shot short and gentle', () => {
    for (const id of [...STATUS_IDS, ...ONE_SHOT_IDS]) {
      const { k, ctx } = kit();
      const synth = synthFor(id);
      if (!('play' in synth)) throw new Error(`${id} should be a one-shot`);
      const end = synth.play(k, 1);
      expect(end - 1, id).toBeGreaterThan(0.01);
      expect(end - 1, id).toBeLessThanOrEqual(2.6);
      expect(peak(ctx, k.out), id).toBeLessThanOrEqual(0.08);
    }
  });

  it('keeps every bed very quiet, and stops it cleanly', () => {
    for (const id of BED_IDS) {
      const { k, ctx } = kit();
      const synth = synthFor(id);
      if (!('loop' in synth)) throw new Error(`${id} should be a bed`);
      const stop = synth.loop(k);
      expect(peak(ctx, k.out), id).toBeLessThanOrEqual(0.05);
      stop();
    }
  });
});
