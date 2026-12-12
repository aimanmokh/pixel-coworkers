import { isNight } from './world';

/**
 * Office radio, off by default: a quiet procedural chiptune loop (pulse-wave lead, triangle
 * bass, noise hi-hat) synthesised with WebAudio, so there are no music files to ship. Bright
 * by day, slow and minor at night. The song changes every three hours of local time; its code
 * is shown in the toggle's tooltip.
 */

export type Mood = 'day' | 'night';

export interface Step {
  readonly lead: number | null;
  readonly bass: number | null;
  readonly hat: boolean;
}

export interface Song {
  readonly bpm: number;
  readonly root: number;
  readonly steps: readonly Step[];
}

/** Scale degrees in semitones above the root. */
export const SCALES: Readonly<Record<Mood, readonly number[]>> = {
  day: [0, 2, 4, 7, 9],
  night: [0, 3, 5, 7, 10],
};
const ROOT: Readonly<Record<Mood, number>> = { day: 60, night: 57 };
const BPM: Readonly<Record<Mood, number>> = { day: 112, night: 84 };
/** Bass root of each bar, in semitones above the song root (one octave down). */
const PROGRESSION: Readonly<Record<Mood, readonly number[]>> = { day: [0, 9, 5, 7], night: [0, 8, 3, 10] };
const BARS = 4;
const STEPS_PER_BAR = 8;
const REST_CHANCE = 0.3;

/** Small seeded generator (mulberry32), so a seed always gives the same song. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A melody that wanders up and down the scale a step or two at a time, with some rests. */
function melody(rand: () => number, mood: Mood): (number | null)[] {
  const scale = SCALES[mood];
  const span = scale.length * 2;
  let degree = Math.floor(rand() * scale.length);
  return Array.from({ length: BARS * STEPS_PER_BAR }, () => {
    if (rand() < REST_CHANCE) return null;
    degree = Math.max(0, Math.min(span - 1, degree + Math.round((rand() - 0.5) * 4)));
    return ROOT[mood] + Math.floor(degree / scale.length) * 12 + scale[degree % scale.length]!;
  });
}

export function composeSong(seed: number, mood: Mood): Song {
  const lead = melody(random(seed), mood);
  const root = ROOT[mood];
  const steps = lead.map((note, i): Step => {
    const bar = Math.floor(i / STEPS_PER_BAR);
    const beat = i % STEPS_PER_BAR;
    const bassRoot = root - 12 + PROGRESSION[mood][bar % BARS]!;
    const bass = beat === 0 ? bassRoot : beat === 4 ? bassRoot + 7 : null;
    return { lead: note, bass, hat: i % 2 === 1 };
  });
  return { bpm: BPM[mood], root, steps };
}

/** Same three-hour block, same song: calendar day number times eight plus the block (clock changes cannot repeat a day). */
export function songSeed(d: Date): number {
  const day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  return day * 8 + Math.floor(d.getHours() / 3);
}

export function moodAt(d: Date): Mood {
  return isNight(d.getHours() + d.getMinutes() / 60) ? 'night' : 'day';
}

/** "song 1A2B · day": what is (or would be) playing at `d`. */
export function songLabel(d: Date): string {
  return `song ${songCode(songSeed(d))} · ${moodAt(d)}`;
}

export function songCode(seed: number): string {
  return seed.toString(36).toUpperCase().padStart(4, '0');
}

export function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
