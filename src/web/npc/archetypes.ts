import type { Archetype, Prop, StopKind } from './types';

/**
 * What each kind of passer-by is like: pace, what they carry, how likely they are to cross, take
 * the bus or stop on the way, and whether they stop to chat.
 */
export interface ArchetypeSpec {
  /** Walking pace, tiles (metres) per second. */
  readonly speed: number;
  /** Props, one picked at random (an empty list = nothing carried). */
  readonly props: readonly (Prop | null)[];
  readonly cross: number;
  /** Chance of taking the bus in rush hour (and a third of that otherwise). */
  readonly bus: number;
  /** Stops they might make on the way, with a chance each. */
  readonly stops: ReadonlyArray<readonly [StopKind, number]>;
  /** Stops to chat or wave with others. */
  readonly sociable: boolean;
  /** Bounces as they go (jogging). */
  readonly bob: boolean;
}

export const ARCHETYPES: Readonly<Record<Archetype, ArchetypeSpec>> = {
  commuter: { speed: 1.4, props: ['briefcase', 'tote', 'briefcase', null], cross: 0.2, bus: 0.45, stops: [['check', 0.25], ['glance', 0.1]], sociable: true, bob: false },
  jogger: { speed: 2.9, props: [null], cross: 0.1, bus: 0, stops: [], sociable: false, bob: true },
  dogwalker: { speed: 1.0, props: ['dog'], cross: 0.25, bus: 0, stops: [['glance', 0.15]], sociable: true, bob: false },
  parent: { speed: 1.0, props: ['stroller', 'stroller', 'tote'], cross: 0.3, bus: 0.1, stops: [['glance', 0.2]], sociable: true, bob: false },
  elderly: { speed: 0.75, props: [null, 'tote'], cross: 0.3, bus: 0.35, stops: [['glance', 0.4], ['check', 0.05]], sociable: true, bob: false },
  student: { speed: 1.35, props: ['backpack'], cross: 0.25, bus: 0.5, stops: [['check', 0.35]], sociable: true, bob: false },
  courier: { speed: 1.65, props: ['parcel'], cross: 0.35, bus: 0, stops: [], sociable: false, bob: false },
  tourist: { speed: 0.95, props: ['map', 'backpack'], cross: 0.35, bus: 0.15, stops: [['photo', 0.8], ['glance', 0.4]], sociable: false, bob: false },
  phoner: { speed: 1.05, props: [null, 'tote'], cross: 0.15, bus: 0.1, stops: [['phone', 0.95]], sociable: false, bob: false },
  coffee: { speed: 1.15, props: ['cup'], cross: 0.2, bus: 0.15, stops: [['bin', 0.7], ['check', 0.2]], sociable: true, bob: false },
  nightshift: { speed: 1.2, props: ['backpack', 'tote', null], cross: 0.15, bus: 0.2, stops: [['lamp', 0.35], ['check', 0.3]], sociable: false, bob: false },
};

/** How long each kind of stop lasts, ms. */
export const STOP_MS: Readonly<Record<StopKind, readonly [number, number]>> = {
  glance: [1200, 2400],
  phone: [6000, 12000],
  check: [2500, 5000],
  photo: [3000, 5000],
  bin: [900, 1300],
  lamp: [8000, 15000],
  'look-up': [2500, 4000],
  'greet-dog': [3500, 5000],
  wave: [900, 1200],
  chat: [4000, 8000],
};
