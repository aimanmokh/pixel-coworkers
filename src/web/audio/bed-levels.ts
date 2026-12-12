import { isLunch } from '../canteen-life';
import type { Weather } from '../weather';
import { isNight } from '../world';
import type { BedId } from './manifest';
import { clamp01 } from './mix-rules';

/**
 * How loud each ambience bed should be from the state of the world (docs/SOUND.md "Beds"),
 * before the camera's say (the engine scales anchored beds by what is on screen).
 */

export interface BedInput {
  readonly hour: number;
  readonly weather: Weather;
  /** Heavy rain: when rain is forced (?weather=rain). */
  readonly heavyRain: boolean;
  /** People working at desks right now. */
  readonly atDesks: number;
  readonly inCanteen: number;
  /** 0..1: how hard the servers work (people running commands). */
  readonly serverLoad: number;
  readonly rush: boolean;
}

const DAWN = { from: 5.25, to: 8.5 } as const;

export function bedLevels(i: BedInput): Readonly<Record<BedId, number>> {
  const rain = i.weather === 'rain';
  return {
    'room-tone': 0.6,
    'office-activity': clamp01(i.atDesks / 6),
    'street-traffic': i.rush ? 0.9 : 0.55,
    'rain-light': rain && !i.heavyRain ? 0.8 : 0,
    'rain-heavy': rain && i.heavyRain ? 0.9 : 0,
    wind: i.weather === 'snow' ? 0.7 : 0,
    'dawn-birds': i.hour >= DAWN.from && i.hour < DAWN.to && !rain && i.weather !== 'snow' ? 0.7 : 0,
    'night-crickets': isNight(i.hour) && i.weather === 'clear' ? 0.6 : 0,
    'server-fans': 0.45 + 0.55 * clamp01(i.serverLoad),
    'canteen-murmur': isLunch(i.hour) && i.inCanteen > 0 ? clamp01(0.4 + i.inCanteen * 0.15) : 0,
  };
}
