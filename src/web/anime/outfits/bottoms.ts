import type { Bottom, Shoe } from './garments';

/** Trousers, skirts, and the lower half of the full outfits. */
export const BOTTOMS = {
  jeans: {
    name: 'jeans, turned up',
    kind: 'legs',
    sexes: ['m', 'f'],
    turnUp: true,
    modest: true,
  },
  chinos: {
    name: 'chinos',
    kind: 'legs',
    sexes: ['m', 'f'],
    modest: true,
  },
  wide: {
    name: 'wide trousers',
    kind: 'legs',
    sexes: ['m', 'f'],
    wide: true,
    modest: true,
  },
  shorts: {
    name: 'knee-length shorts',
    kind: 'legs',
    sexes: ['m'],
    to: 23,
  },
  pleated: {
    name: 'pleated skirt',
    kind: 'skirt',
    sexes: ['f'],
    to: 24,
    half: 4,
    flare: 1.3,
    folds: 'pleat',
  },
  'a-line': {
    name: 'long A-line skirt',
    kind: 'skirt',
    sexes: ['f'],
    to: 26,
    half: 3.6,
    flare: 2,
    folds: 'plain',
    modest: true,
  },
  kain: {
    name: 'kain (with baju kurung)',
    kind: 'skirt',
    sexes: ['f'],
    to: 26,
    half: 4,
    flare: 0.3,
    folds: 'plain',
    modest: true,
  },
  seluar: {
    name: 'seluar (with baju Melayu)',
    kind: 'legs',
    sexes: ['m'],
    ramp: 'top',
  },
  'suit-trousers': {
    name: 'suit trousers',
    kind: 'legs',
    sexes: ['m', 'f'],
    ramp: 'top',
    modest: true,
  },
  'dress-knee': {
    name: 'dress, to the knee',
    kind: 'skirt',
    sexes: ['f'],
    to: 24,
    half: 3.8,
    flare: 1.5,
    folds: 'soft',
    ramp: 'top',
  },
  'dress-long': {
    name: 'dress, to the ankle',
    kind: 'skirt',
    sexes: ['f'],
    to: 26,
    half: 3.6,
    flare: 1.7,
    folds: 'soft',
    hem: 'accent',
    ramp: 'top',
    modest: true,
  },
} as const satisfies Readonly<Record<string, Bottom>>;
export type BottomId = keyof typeof BOTTOMS;
export const bottomOf = (id: BottomId): Bottom => BOTTOMS[id];

export const SHOES = {
  classic: {
    name: 'shoes',
  },
  sneakers: {
    name: 'sneakers',
    sole: 'f7f3ea',
  },
  loafers: {
    name: 'loafers',
  },
  boots: {
    name: 'boots',
    cut: 'boot',
  },
  flats: {
    name: 'flats',
    cut: 'flat',
  },
} as const satisfies Readonly<Record<string, Shoe>>;
export type ShoeId = keyof typeof SHOES;
export const shoeOf = (id: ShoeId): Shoe => SHOES[id];
