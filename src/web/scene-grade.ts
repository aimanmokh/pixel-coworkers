import { hexChannels, stepMix } from './pixel-light';
import { skyColoursAt, type SkyColours } from './sky-colours';
import type { Weather } from './weather';
import { isNight } from './world';

/**
 * One grade for the whole scene from the hour and the weather (review round 2: "weather and time
 * of day light the whole scene"). By day the sky, the ground, the street and the building take the
 * same light: an overcast grey ramp and no sun in rain and snow, a cool grey multiply and wet ground
 * in rain, a warm multiply at dawn and dusk with the street lamps fading in. The night pass
 * (iso-light.ts) owns the night, so the grade never touches it: night stays warm and smooth.
 */

export interface SceneGrade {
  readonly sky: SkyColours;
  readonly sun: 'full' | 'dim' | 'none';
  readonly stars: boolean;
  /** Multiply over everything outdoors and the building's outside (null: none). */
  readonly outdoor: string | null;
  /** Multiply over the inside of the building, lighter than outdoors (its lights are on). */
  readonly indoor: string | null;
  /** A further multiply over the open ground: wet in rain. */
  readonly ground: string | null;
  /** Street lamps, 0 off .. 1 fully lit. */
  readonly lamps: number;
  /** Wet sheen on the road and pavement, 0..1. */
  readonly sheen: number;
  /** Rain streaks and snowflakes on screen. */
  readonly drops: number;
  readonly flakes: number;
}

const WHITE = '#ffffff';
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Light through each weather: none in clear, a little grey under cloud, cool grey rain, pale cool snow. */
const WEATHER_TINT: Readonly<Record<Weather, string>> = { clear: WHITE, cloudy: '#e8ebf0', rain: '#a9b2c2', snow: '#d9dfe9' };
/** How much of the sun's warm colour gets through the cloud. */
const WARMTH_THROUGH: Readonly<Record<Weather, number>> = { clear: 1, cloudy: 0.7, rain: 0.45, snow: 0.45 };
/** Golden light as the sun gets low, rosy and dim just before night. */
const DUSK_GOLD = '#ffdcb0';
const DUSK_END = '#b8847f';
const WET_GROUND = '#bfc6d1';

/** 0 by day and at night; rising to 1 at nightfall in the evening, a gentler warmth after dawn. */
export function duskWarmth(hour: number): number {
  if (isNight(hour)) return 0;
  if (hour >= 12) return clamp01((hour - 16.75) / 2.5);
  return 0.7 * clamp01((8.25 - hour) / 1.75);
}

function duskColour(warmth: number): string {
  if (warmth <= 0) return WHITE;
  return warmth <= 0.5 ? stepMix(WHITE, DUSK_GOLD, warmth / 0.5) : stepMix(DUSK_GOLD, DUSK_END, (warmth - 0.5) / 0.5);
}

/** Two multiply colours as one. */
export function multiplyHex(a: string, b: string): string {
  const [ar, ag, ab] = hexChannels(a);
  const [br, bg, bb] = hexChannels(b);
  return `#${[ar * br, ag * bg, ab * bb].map((v) => Math.round(v / 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Street lamps: on all night, fading in over the hour before nightfall (earlier under heavy cloud) and out after dawn. */
export function lampLevel(hour: number, weather: Weather): number {
  if (isNight(hour)) return 1;
  const shift = weather === 'rain' || weather === 'snow' ? 2.5 : weather === 'cloudy' ? 0.5 : 0;
  if (hour >= 12) return clamp01((hour - (17.75 - shift)) / 1.25);
  return clamp01((7.75 + shift * 0.4 - hour) / 1.25);
}

const OVERCAST: Readonly<Record<Weather, readonly [share: number, gain: number]>> = { clear: [0, 1], cloudy: [0.35, 0.97], rain: [0.9, 0.72], snow: [0.85, 1.02] };

function overcastColour(hex: string, share: number, gain: number): string {
  const [r, g, b] = hexChannels(hex);
  const l = (0.3 * r + 0.59 * g + 0.11 * b) * gain;
  const grey = [l * 0.95, l * 0.98, l * 1.04].map((v) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0')).join('');
  return stepMix(hex, `#${grey}`, share);
}

/** The sky under cloud: each colour pulled toward a cool grey of its own brightness (darker for rain, paler for snow). */
export function overcastSky(c: SkyColours, weather: Weather): SkyColours {
  const [share, gain] = OVERCAST[weather];
  if (share === 0) return c;
  return { top: overcastColour(c.top, share, gain), low: overcastColour(c.low, share, gain), horizon: overcastColour(c.horizon, share, gain) };
}

function daylightGrade(hour: number, weather: Weather): Pick<SceneGrade, 'outdoor' | 'indoor' | 'ground'> {
  if (isNight(hour)) return { outdoor: null, indoor: null, ground: null };
  const outdoor = multiplyHex(WEATHER_TINT[weather], duskColour(duskWarmth(hour) * WARMTH_THROUGH[weather]));
  if (outdoor === WHITE) return { outdoor: null, indoor: null, ground: null };
  return { outdoor, indoor: stepMix(outdoor, WHITE, 0.55), ground: weather === 'rain' ? WET_GROUND : null };
}

/** The grade for this hour (0..24) and weather. */
export function sceneGrade(hour: number, weather: Weather): SceneGrade {
  const clearish = weather === 'clear' || weather === 'cloudy';
  return {
    sky: overcastSky(skyColoursAt(hour), weather),
    sun: weather === 'clear' ? 'full' : weather === 'cloudy' ? 'dim' : 'none',
    stars: clearish,
    ...daylightGrade(hour, weather),
    lamps: lampLevel(hour, weather),
    sheen: weather === 'rain' ? 1 : 0,
    drops: weather === 'rain' ? 240 : 0,
    flakes: weather === 'snow' ? 340 : 0,
  };
}
