import { DECOR } from './decor';
import { ISO_ENV } from './iso-env';
import { ISO_PEOPLE } from './iso-people';
import type { Sprite, SpriteSet } from './format';
import { LOUNGE } from './lounge';
import { PEOPLE } from './people';
import { PET } from './pet';
import { TILES } from './tiles';
import { WORK } from './work';

export const SPRITE_SETS: readonly SpriteSet[] = [WORK, DECOR, LOUNGE, TILES, PEOPLE, PET, ISO_ENV, ISO_PEOPLE];

export const SPRITES: ReadonlyMap<string, Sprite> = new Map(SPRITE_SETS.flatMap((set) => set.sprites.map((s) => [s.name, s] as const)));
