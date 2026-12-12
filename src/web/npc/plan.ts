import { ARCHETYPES, STOP_MS } from './archetypes';
import { BINS, inKeepClear, inNarrow, LINGER_LAMPS, band } from './pavement';
import { between, chance, type Rng } from './rng';
import { isRush } from './schedule';
import type { Archetype, Errand, Heading, Prop, Side, Stop, StopKind, Weather } from './types';

/**
 * A civilian's plan for their walk, decided when they appear: their errand (just passing, crossing
 * at the zebra, taking the bus, or ducking under the shelter out of the rain) and the stops on the
 * way, in the order they will reach them.
 */

/** Where stops may happen: in view, but never at the door, the crossing, the shelter or its queue. */
const VIEW = { from: -1, to: 41 } as const;
const QUEUE_ZONE = { from: 2, to: 11 } as const;

function stopSpotOk(side: Side, x: number): boolean {
  if (x < VIEW.from || x > VIEW.to || inKeepClear(x)) return false;
  return side === 'far' || ((x < QUEUE_ZONE.from || x > QUEUE_ZONE.to) && !inNarrow('near', x));
}

function randomSpot(r: Rng, side: Side): number | null {
  for (let i = 0; i < 8; i++) {
    const x = between(r, VIEW.from, VIEW.to);
    if (stopSpotOk(side, x)) return x;
  }
  return null;
}

function stopAt(kind: StopKind, r: Rng, side: Side, prop: Prop | null): Stop | null {
  const ms = between(r, ...STOP_MS[kind]);
  const { min, max } = band(side, 20);
  if (kind === 'bin') {
    if (prop !== 'cup' || side !== 'near') return null;
    const bins = BINS.filter((x) => !inKeepClear(x));
    const x = bins[Math.floor(r() * bins.length)];
    return x === undefined ? null : { kind, at: x + 0.1, ms, y: max };
  }
  if (kind === 'lamp') {
    if (side !== 'near') return null;
    const x = LINGER_LAMPS[Math.floor(r() * LINGER_LAMPS.length)];
    return x === undefined ? null : { kind, at: x + 0.35, ms, y: max };
  }
  const at = randomSpot(r, side);
  if (at === null) return null;
  // Facing the office (glance, photo) is done from the near pavement's building side or the far one.
  return { kind, at, ms, y: kind === 'photo' && side === 'far' ? max : min + 0.05 };
}

/** The stops along the way, sorted in walking order; at most two. */
export function planStops(r: Rng, archetype: Archetype, side: Side, heading: Heading, prop: Prop | null, night: boolean): Stop[] {
  const stops: Stop[] = [];
  for (const [kind, p] of ARCHETYPES[archetype].stops) {
    if (stops.length >= 2 || !chance(r, p)) continue;
    if (kind === 'lamp' && !night) continue;
    const s = stopAt(kind, r, side, prop);
    if (s && !stops.some((o) => Math.abs((o.at ?? 0) - (s.at ?? 0)) < 3)) stops.push(s);
  }
  return stops.sort((a, b) => ((a.at ?? 0) - (b.at ?? 0)) * heading);
}

export interface Context {
  readonly hour: number;
  readonly weekday: number;
  readonly weather: Weather;
  readonly umbrella: boolean;
}

/** What they came out for. */
export function planErrand(r: Rng, archetype: Archetype, side: Side, c: Context): Errand {
  const spec = ARCHETYPES[archetype];
  const busChance = spec.bus * (isRush(c.hour, c.weekday) ? 1 : 0.35);
  if (side === 'near' && chance(r, busChance)) return { kind: 'bus' };
  if (chance(r, spec.cross)) return { kind: 'cross' };
  const wet = c.weather === 'rain' && !c.umbrella && archetype !== 'jogger';
  if (side === 'near' && wet && chance(r, 0.45)) return { kind: 'shelter', ms: between(r, 15_000, 40_000) };
  return { kind: 'pass' };
}
