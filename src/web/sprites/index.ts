import type { Sprite, SpriteSet } from './format';
import { FURNI_BACKROOMS } from './furni-backrooms';
import { FURNI_CANTEEN } from './furni-canteen';
import { FURNI_DOG } from './furni-dog';
import { FURNI_ENGINEERING } from './furni-engineering';
import { FURNI_ENGINEERING_2 } from './furni-engineering-2';
import { FURNI_ENGINEERING_3 } from './furni-engineering-3';
import { FURNI_ENTRANCE } from './furni-entrance';
import { FURNI_FACING } from './furni-facing';
import { FURNI_FACING_2 } from './furni-facing-2';
import { FURNI_INTERIOR } from './furni-interior';
import { FURNI_INTERIOR_2 } from './furni-interior-2';
import { FURNI_INTERIOR_HAND } from './furni-interior-hand';
import { FURNI_LOBBY } from './furni-lobby';
import { FURNI_LOUNGE } from './furni-lounge';
import { FURNI_OUTDOOR } from './furni-outdoor';
import { FURNI_POD } from './furni-pod';
import { FURNI_PROPS } from './furni-props';
import { FURNI_PROPS_2 } from './furni-props-2';
import { FURNI_SCALE } from './furni-scale';
import { FURNI_SHELL } from './furni-shell';
import { FURNI_STREET } from './furni-street';
import { FURNI_WORK } from './furni-work';
import { NPC_PROPS } from './npc-props';
import { PEOPLE } from './people';
import { PEOPLE_SETS } from './people/index';
import { leftWallSprites } from '../wall-left-sprites';

export const SPRITE_SETS: readonly SpriteSet[] = [PEOPLE, FURNI_SHELL, FURNI_WORK, FURNI_LOUNGE, FURNI_PROPS, FURNI_PROPS_2, FURNI_INTERIOR, FURNI_INTERIOR_2, FURNI_INTERIOR_HAND, FURNI_POD, FURNI_OUTDOOR, FURNI_STREET, FURNI_ENTRANCE, FURNI_SCALE, FURNI_DOG, FURNI_BACKROOMS, FURNI_LOBBY, FURNI_ENGINEERING, FURNI_ENGINEERING_2, FURNI_ENGINEERING_3, NPC_PROPS, FURNI_CANTEEN, FURNI_FACING, FURNI_FACING_2, ...PEOPLE_SETS];

/** Every sprite by name; a later set replaces an earlier sprite of the same name. Set palettes travel with their sprites. */
const BASE: ReadonlyMap<string, Sprite> = new Map(
  SPRITE_SETS.flatMap((set) => set.sprites.map((s) => [s.name, set.palette ? { ...s, palette: set.palette } : s] as const)),
);
/** ...plus the wall art re-stepped for the tall left wall (sprites/wall-left). */
export const SPRITES: ReadonlyMap<string, Sprite> = new Map([...BASE, ...leftWallSprites(BASE).map((s) => [s.name, s] as const)]);
