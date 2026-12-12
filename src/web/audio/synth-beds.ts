import type { BedId } from './manifest';
import { notes, type BedStop, type Kit } from './synth-kit';

/**
 * Synthesised stand-ins for the ambience beds: filtered noise for room tone, traffic, rain and
 * wind, slow wobbles so they breathe, and sparse chirps for birds. Very quiet: the engine fades
 * each one in and out with what is on screen.
 */

export type Loop = (k: Kit) => BedStop;

interface NoiseBed {
  readonly filter: BiquadFilterType;
  readonly freq: number;
  readonly q?: number;
  readonly vol: number;
  /** A slow wobble of the filter frequency: [rate Hz, depth Hz]. */
  readonly sweep?: readonly [number, number];
  /** A wobble of the level: [rate Hz, depth as a share of vol]. */
  readonly pulse?: readonly [number, number];
}

function wobble(k: Kit, param: AudioParam, rate: number, depth: number): OscillatorNode {
  const lfo = k.ctx.createOscillator();
  lfo.frequency.value = rate;
  const amount = k.ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
  return lfo;
}

function noiseBed(spec: NoiseBed): Loop {
  return (k) => {
    const src = k.ctx.createBufferSource();
    src.buffer = k.noise;
    src.loop = true;
    const f = k.ctx.createBiquadFilter();
    f.type = spec.filter;
    f.frequency.value = spec.freq;
    f.Q.value = spec.q ?? 0.7;
    const g = k.ctx.createGain();
    g.gain.value = spec.vol;
    src.connect(f).connect(g).connect(k.out);
    src.start(0, Math.random());
    const lfos = [spec.sweep ? wobble(k, f.frequency, ...spec.sweep) : null, spec.pulse ? wobble(k, g.gain, spec.pulse[0], spec.pulse[1] * spec.vol) : null];
    return () => [src, ...lfos].forEach((n) => n?.stop());
  };
}

/** Something that happens now and then (a bird, a hum swell), scheduled every `everyMs` give or take. */
function nowAndThen(everyMs: number, play: (k: Kit, at: number) => number): Loop {
  return (k) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const next = (): void => {
      timer = setTimeout(() => {
        play(k, k.ctx.currentTime + 0.02);
        next();
      }, everyMs * (0.5 + Math.random()));
    };
    next();
    return () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };
  };
}

function chirp(k: Kit, at: number): number {
  const base = 2800 + Math.random() * 1400;
  return notes(k, [base, base * 1.25, base], at, 0.09, { len: 0.07, vol: 0.006 });
}

function hum(k: Kit, freq: number, vol: number): BedStop {
  const osc = k.ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = freq;
  const g = k.ctx.createGain();
  g.gain.value = vol;
  osc.connect(g).connect(k.out);
  osc.start();
  return () => osc.stop();
}

function crickets(k: Kit): BedStop {
  const carrier = k.ctx.createOscillator();
  carrier.frequency.value = 4400;
  const g = k.ctx.createGain();
  g.gain.value = 0;
  carrier.connect(g).connect(k.out);
  carrier.start();
  const trill = wobble(k, g.gain, 28, 0.0025);
  const gate = wobble(k, trill.frequency, 0.4, 6);
  return () => [carrier, trill, gate].forEach((n) => n.stop());
}

export const BED_SYNTHS: Readonly<Record<BedId, Loop>> = {
  'room-tone': noiseBed({ filter: 'lowpass', freq: 220, vol: 0.05 }),
  'office-activity': noiseBed({ filter: 'bandpass', freq: 2600, q: 1.2, vol: 0.008, pulse: [0.7, 0.6] }),
  'street-traffic': noiseBed({ filter: 'lowpass', freq: 520, vol: 0.05, sweep: [0.08, 200] }),
  'rain-light': noiseBed({ filter: 'bandpass', freq: 4200, q: 0.4, vol: 0.02 }),
  'rain-heavy': noiseBed({ filter: 'bandpass', freq: 2400, q: 0.25, vol: 0.04 }),
  wind: noiseBed({ filter: 'bandpass', freq: 500, q: 2, vol: 0.03, sweep: [0.15, 250] }),
  'dawn-birds': nowAndThen(2600, chirp),
  'night-crickets': crickets,
  'server-fans': (k) => {
    const stopHiss = noiseBed({ filter: 'bandpass', freq: 180, q: 1, vol: 0.04 })(k);
    const stopHum = hum(k, 120, 0.002);
    return () => [stopHiss, stopHum].forEach((stop) => stop());
  },
  'canteen-murmur': noiseBed({ filter: 'bandpass', freq: 520, q: 1.5, vol: 0.02, pulse: [3.1, 0.35] }),
};
