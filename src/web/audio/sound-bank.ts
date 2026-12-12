import type { SoundDef, SoundLookup } from './engine';
import { isSoundId, SOUNDS, type SoundId, type SoundSpec } from './manifest';
import type { SampleBank } from './samples';
import type { Placement } from './spatial';
import { synthFor } from './synth';
import type { BedStop, Kit } from './synth-kit';

/**
 * Turns the manifest into what the engine plays: the recording when its file has loaded,
 * otherwise the synthesised version of the same sound.
 */

const PLACEMENT: Readonly<Record<SoundSpec['kind'], Placement>> = { cue: 'status', oneshot: 'world', bed: 'bed' };

function playBuffer(k: Kit, buf: AudioBuffer, at: number): number {
  const src = k.ctx.createBufferSource();
  src.buffer = buf;
  src.connect(k.out);
  src.start(at);
  return at + buf.duration;
}

function loopBuffer(k: Kit, buf: AudioBuffer): BedStop {
  const src = k.ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(k.out);
  src.start(0, Math.random() * buf.duration);
  return () => src.stop();
}

export function soundDef(id: SoundId, samples: SampleBank): SoundDef {
  const spec = SOUNDS[id];
  const synth = synthFor(id);
  const base = { category: spec.category, placement: PLACEMENT[spec.kind], cooldownMs: spec.cooldownMs, important: spec.important === true };
  if ('loop' in synth) {
    return { ...base, loop: (k) => {
      const buf = samples.get(id, k.ctx);
      return buf ? loopBuffer(k, buf) : synth.loop(k);
    } };
  }
  return { ...base, play: (k, at) => {
    const buf = samples.get(id, k.ctx);
    return buf ? playBuffer(k, buf, at) : synth.play(k, at);
  } };
}

export function soundLookup(samples: SampleBank): SoundLookup {
  const defs = new Map<string, SoundDef>();
  return (id) => {
    if (!isSoundId(id)) return undefined;
    if (!defs.has(id)) defs.set(id, soundDef(id, samples));
    return defs.get(id);
  };
}
