import { ISO_PEOPLE } from './iso-people';
import { ISO_PEOPLE_EXTRA } from './iso-people-extra';
import type { Sprite, SpriteSet } from './format';
import { FURNI_DOG } from './furni-dog';
import { FURNI_LOUNGE } from './furni-lounge';
import { FURNI_OUTDOOR } from './furni-outdoor';
import { FURNI_PROPS } from './furni-props';
import { FURNI_PROPS_2 } from './furni-props-2';
import { FURNI_SHELL } from './furni-shell';
import { FURNI_WORK } from './furni-work';
import { PEOPLE } from './people';
import { PEOPLE_SETS } from './people/index';

export const SPRITE_SETS: readonly SpriteSet[] = [PEOPLE, ISO_PEOPLE, ISO_PEOPLE_EXTRA, FURNI_SHELL, FURNI_WORK, FURNI_LOUNGE, FURNI_PROPS, FURNI_PROPS_2, FURNI_OUTDOOR, FURNI_DOG, ...PEOPLE_SETS];

/** Every sprite by name; a later set replaces an earlier sprite of the same name. Set palettes travel with their sprites. */
export const SPRITES: ReadonlyMap<string, Sprite> = new Map(
  SPRITE_SETS.flatMap((set) => set.sprites.map((s) => [s.name, set.palette ? { ...s, palette: set.palette } : s] as const)),
);
