import type { Face } from '../../core/mood';
import type { Arms } from '../person';
import type { Weather } from '../weather';

/**
 * The civilian population of the street (docs/STANDARD.md): passers-by with their own look,
 * archetype, routine and reactions. Civilians only: never inside the building, never a lanyard,
 * never a name tag or a text bubble, so they never compete with the office agents for attention.
 */

export type Archetype =
  | 'commuter'
  | 'jogger'
  | 'dogwalker'
  | 'parent'
  | 'elderly'
  | 'student'
  | 'courier'
  | 'tourist'
  | 'phoner'
  | 'coffee'
  | 'nightshift';

/** Which pavement: the one in front of the office, or the far one across the road. */
export type Side = 'near' | 'far';
/** Walking along +x (screen down-right) or -x (screen up-left). */
export type Heading = 1 | -1;
export type Facing = 'up' | 'down' | 'left' | 'right';

/** What a civilian carries or brings along. */
export type Prop = 'briefcase' | 'tote' | 'backpack' | 'cup' | 'parcel' | 'stroller' | 'dog' | 'map';

/** Tiny icons over a head: never text. */
export type Icon = 'dots' | 'heart' | 'note' | 'bang' | 'smile';

/** A stop on the way: where, what for, and for how long. */
export type StopKind = 'glance' | 'phone' | 'check' | 'photo' | 'bin' | 'lamp' | 'look-up' | 'greet-dog' | 'wave' | 'chat';

export interface Stop {
  readonly kind: StopKind;
  /** Tile x where it happens (null: right where they are). */
  readonly at: number | null;
  readonly ms: number;
  /** Where to stand across the pavement while stopped (null: step to the building-side edge). */
  readonly y?: number | null;
}

/** The plan for one visit to the street, decided when the civilian appears. */
export type Errand =
  | { readonly kind: 'pass' }
  | { readonly kind: 'cross' }
  | { readonly kind: 'bus' }
  | { readonly kind: 'shelter'; readonly ms: number };

export type Mode =
  | 'walk'
  | 'stop'
  | 'to-kerb'
  | 'kerb'
  | 'cross'
  | 'to-shelter'
  | 'wait-bus'
  | 'board'
  | 'huddle'
  | 'gone';

export interface Look3 {
  readonly dir: Facing;
  readonly arms: Arms;
  readonly face?: Face;
  readonly activity?: 'chat' | 'wave' | null;
  readonly seated?: boolean;
}

/** Everything the street tells the civilians each tick. */
export interface StreetInput {
  readonly hour: number;
  /** 0 = Sunday ... 6 = Saturday. */
  readonly weekday: number;
  readonly weather: Weather;
  readonly night: boolean;
  readonly street: StreetView;
  /** Office people standing or walking outside (tile positions), so civilians make way for them. */
  readonly agents: readonly (readonly [number, number])[];
  /** The boss on foot outside (Walk as Boss; tiles, vx along the pavement), whom everyone goes round. */
  readonly boss?: { readonly x: number; readonly y: number; readonly vx: number } | null;
  /** Whether the office dog is near the front door, to greet passing dogs. */
  readonly officeDogAtDoor: boolean;
}

/** A vehicle as the civilians see it (built by the Street side; see street-api.ts). */
export interface VehicleView {
  readonly kind: string;
  /** Middle, tiles. */
  readonly x: number;
  readonly y: number;
  /** Length along x and width along y, tiles. */
  readonly len: number;
  readonly wide: number;
  /** Tiles per second along +x; 0 when stopped. */
  readonly speed: number;
}

/** What civilians need from the street (implemented by the Street agent; an adapter over traffic.ts for now). */
export interface StreetView {
  readonly vehicles: readonly VehicleView[];
  /** The bus at the shelter, or null when no bus is at the stop: whether its doors are open, and the kerb points by its doors. */
  readonly bus: { readonly doorsOpen: boolean; readonly doors: readonly (readonly [number, number])[] } | null;
}

export type { Weather };
