import type { OneShotId } from './manifest';
import type { Play } from './synth-cues';
import { noise, notes, tone, type Kit } from './synth-kit';

/**
 * Soft synthesised stand-ins for the one-shots that will be CC0 recordings (docs/SOUND.md), so
 * the whole system is audible now. Gentle and short on purpose: a recording replaces each one
 * as soon as its file is dropped in (samples.ts).
 */

type FoleyId = Exclude<OneShotId, 'arcade-blips' | 'zebra-beeper' | 'kiosk-chirp' | 'copier-jam' | 'card-reader' | 'shooting-star' | 'bus-led-tick' | 'dog-boof'>;

/** `count` short noise ticks spread over `span` seconds, a little uneven like real hands. */
function ticks(k: Kit, at: number, count: number, span: number, spec: { vol: number; freq: number; filter?: BiquadFilterType; len?: number }): number {
  let end = at;
  for (let i = 0; i < count; i++) {
    const t = at + (span * (i + Math.random() * 0.6)) / count;
    end = Math.max(end, noise(k, { at: t, len: spec.len ?? 0.025, vol: spec.vol * (0.7 + Math.random() * 0.3), filter: spec.filter ?? 'bandpass', freq: spec.freq, q: 2 }));
  }
  return end;
}

const max = (...ends: number[]): number => Math.max(...ends);

export const FOLEY_SYNTHS: Readonly<Record<FoleyId, Play>> = {
  typing: (k, at) => ticks(k, at, 7, 0.9, { vol: 0.05, freq: 3200 }),
  'mouse-click': (k, at) => ticks(k, at, 2, 0.16, { vol: 0.05, freq: 4500, filter: 'highpass', len: 0.012 }),
  'chair-roll': (k, at) => noise(k, { at, len: 0.45, vol: 0.025, freq: 600, freqEnd: 350, q: 0.7, attack: 0.05 }),
  footsteps: (k, at) => noise(k, { at, len: 0.07, vol: 0.05, filter: 'lowpass', freq: 420 }),
  'glass-door': (k, at) => max(noise(k, { at, len: 0.6, vol: 0.02, freq: 1200, freqEnd: 600, attack: 0.15 }), tone(k, { freq: 2600, at: at + 0.1, len: 0.25, vol: 0.004 })),
  'desk-bell': (k, at) => max(tone(k, { freq: 2093, at, len: 1.2, vol: 0.04, attack: 0.002 }), tone(k, { freq: 5230, at, len: 0.5, vol: 0.008, attack: 0.002 })),
  'phone-ring': (k, at) => max(notes(k, [1400, 1750, 1400, 1750, 1400, 1750], at, 0.05, { len: 0.05, vol: 0.014 }), notes(k, [1400, 1750, 1400, 1750, 1400, 1750], at + 0.5, 0.05, { len: 0.05, vol: 0.014 })),
  printer: (k, at) => max(noise(k, { at, len: 0.9, vol: 0.02, freq: 900, q: 1.5, attack: 0.08 }), tone(k, { type: 'sawtooth', freq: 110, at, len: 0.9, vol: 0.004, attack: 0.08 })),
  'cardboard-box': (k, at) => max(noise(k, { at, len: 0.15, vol: 0.06, filter: 'lowpass', freq: 250 }), noise(k, { at, len: 0.1, vol: 0.02, freq: 1200 })),
  espresso: (k, at) => max(noise(k, { at, len: 2, vol: 0.015, freq: 700, q: 0.5, attack: 0.3 }), tone(k, { type: 'sawtooth', freq: 90, at, len: 1.6, vol: 0.004, attack: 0.2 })),
  'fridge-door': (k, at) => max(noise(k, { at, len: 0.12, vol: 0.05, filter: 'lowpass', freq: 200 }), noise(k, { at, len: 0.3, vol: 0.006, freq: 3000 })),
  microwave: (k, at) => max(tone(k, { type: 'triangle', freq: 120, at, len: 1.4, vol: 0.008, attack: 0.1 }), notes(k, [1000, 1000, 1000], at + 1.4, 0.25, { len: 0.12, vol: 0.018 })),
  vending: (k, at) => max(tone(k, { type: 'sawtooth', freq: 70, freqEnd: 90, at, len: 0.8, vol: 0.006, attack: 0.05 }), noise(k, { at: at + 0.8, len: 0.15, vol: 0.05, filter: 'lowpass', freq: 300 })),
  'ping-pong': (k, at) => max(tone(k, { freq: 1800, freqEnd: 1200, at, len: 0.04, vol: 0.04, attack: 0.001 }), noise(k, { at, len: 0.02, vol: 0.02, filter: 'highpass', freq: 3000 })),
  'paper-bin': (k, at) => max(ticks(k, at, 6, 0.4, { vol: 0.025, freq: 2500, filter: 'highpass', len: 0.03 }), noise(k, { at: at + 0.5, len: 0.08, vol: 0.04, filter: 'lowpass', freq: 300 })),
  'bus-brake': (k, at) => max(noise(k, { at, len: 0.9, vol: 0.01, filter: 'highpass', freq: 3500, freqEnd: 2500, attack: 0.1 }), tone(k, { freq: 2600, freqEnd: 2400, at, len: 0.5, vol: 0.004, attack: 0.1 })),
  'bus-doors': (k, at) => max(noise(k, { at, len: 0.4, vol: 0.02, freq: 1500, attack: 0.05 }), noise(k, { at: at + 0.4, len: 0.1, vol: 0.04, filter: 'lowpass', freq: 200 })),
  'car-horn': (k, at) => max(tone(k, { type: 'sawtooth', freq: 400, at, len: 0.25, vol: 0.01 }), tone(k, { type: 'sawtooth', freq: 500, at, len: 0.25, vol: 0.01 })),
  sweeper: (k, at) => max(noise(k, { at, len: 2.5, vol: 0.012, freq: 2000, q: 0.5, attack: 0.6 }), tone(k, { type: 'sawtooth', freq: 80, at, len: 2.5, vol: 0.004, attack: 0.6 })),
};
