import type { OneShotId, StatusId } from './manifest';
import { noise, notes, tone, type Kit } from './synth-kit';

/**
 * Synthesised status cues and pixel-world bits (docs/SOUND.md "Synthesised"): these stay synth
 * for good, in keeping with the pixel style. Each starts at `at` and returns when it ends.
 */

export type Play = (k: Kit, at: number) => number;

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export const STATUS_SYNTHS: Readonly<Record<StatusId, Play>> = {
  /** Two-note chime, high then lower: someone is waiting on you. */
  'needs-you': (k, at) => notes(k, [880, 660], at, 0.11, { len: 0.35, vol: 0.06 }),
  pass: (k, at) => tone(k, { freq: 1320, at, len: 0.35, vol: 0.06 }),
  /** Soft and low, two notes falling. */
  fail: (k, at) => notes(k, [330, 247], at, 0.16, { type: 'triangle', len: 0.3, vol: 0.06 }),
  'turn-finished': (k, at) => tone(k, { freq: 1760, at, len: 0.06, vol: 0.03 }),
  celebrate: (k, at) => notes(k, [523, 659, 784, 1047], at, 0.11, { len: 0.35, vol: 0.05 }),
  /** A low thunk: the box of old context drops. */
  compaction: (k, at) => Math.max(tone(k, { freq: 120, freqEnd: 70, at, len: 0.25, vol: 0.08 }), noise(k, { at, len: 0.08, vol: 0.04, filter: 'lowpass', freq: 300 })),
  /** A short buzz, twice. */
  'api-error': (k, at) => notes(k, [140, 140], at, 0.14, { type: 'square', len: 0.1, vol: 0.018 }),
};

type PixelId = 'arcade-blips' | 'zebra-beeper' | 'kiosk-chirp' | 'copier-jam' | 'card-reader' | 'shooting-star' | 'bus-led-tick' | 'dog-boof';

export const PIXEL_SYNTHS: Readonly<Record<PixelId, Play>> & Partial<Record<OneShotId, Play>> = {
  'arcade-blips': (k, at) => notes(k, [pick([660, 784, 880]), pick([990, 1175, 1320]), pick([523, 659])], at, 0.07, { type: 'square', len: 0.06, vol: 0.014 }),
  /** The crossing's "safe to cross" pips. */
  'zebra-beeper': (k, at) => notes(k, [2400, 2400], at, 0.12, { type: 'square', len: 0.04, vol: 0.008 }),
  'kiosk-chirp': (k, at) => Math.max(tone(k, { freq: 1500, freqEnd: 2600, at, len: 0.08, vol: 0.025 }), tone(k, { freq: 2600, at: at + 0.09, len: 0.06, vol: 0.02 })),
  /** Three flat warning beeps. */
  'copier-jam': (k, at) => notes(k, [440, 440, 440], at, 0.18, { type: 'square', len: 0.1, vol: 0.012 }),
  /** Badge read, door unlocks: a short rising double beep. */
  'card-reader': (k, at) => notes(k, [1800, 2400], at, 0.07, { len: 0.06, vol: 0.022 }),
  'shooting-star': (k, at) => notes(k, [2093, 2637, 3136, 4186], at, 0.05, { type: 'triangle', len: 0.4, vol: 0.008 }),
  /** The LED sign's characters flicking over. */
  /** The office dog, petted: a soft, happy little "boof-boof", the second a touch higher. */
  'dog-boof': (k, at) =>
    Math.max(
      tone(k, { type: 'triangle', freq: 240, freqEnd: 165, at, len: 0.12, vol: 0.05, attack: 0.01 }),
      noise(k, { at, len: 0.07, vol: 0.02, filter: 'lowpass', freq: 600 }),
      tone(k, { type: 'triangle', freq: 290, freqEnd: 200, at: at + 0.17, len: 0.1, vol: 0.04, attack: 0.01 }),
    ),
  'bus-led-tick': (k, at) => [0, 0.06, 0.12].reduce((end, d) => Math.max(end, noise(k, { at: at + d, len: 0.015, vol: 0.02, filter: 'highpass', freq: 6000 })), at),
};
