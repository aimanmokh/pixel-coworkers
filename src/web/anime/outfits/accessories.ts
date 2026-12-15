import type { Accessory } from './garments';

/** What is worn or carried over an outfit. */
export const ACCESSORIES = {
  lanyard: {
    name: 'lanyard and card',
    sexes: ['m', 'f'],
    share: { m: 16, f: 16 },
    layers: [
      { kind: 'mark', at: [-0.78, 0.78], rows: [16], ink: 'strap' },
      { kind: 'mark', at: [-0.43, 0.43], rows: [17], ink: 'strap' },
      { kind: 'mark', at: [-0.14, 0.14], rows: [18], ink: 'ffffff', hangs: true },
      { kind: 'mark', at: [-0.14, 0.14], rows: [19], ink: 'c3cbdb', hangs: true },
    ],
  },
  scarf: {
    name: 'scarf',
    sexes: ['m', 'f'],
    share: { m: 6, f: 6 },
    layers: [
      { kind: 'mark', at: [-0.43, -0.14, 0.14, 0.43], rows: [16], ink: 'accent:1' },
      { kind: 'mark', at: [0.43], rows: [17, 18, 19], ink: 'accent:1', hangs: true },
      { kind: 'mark', at: [0.43], rows: [20], ink: 'accent:0', hangs: true },
    ],
    neck: { ramp: 'accent', front: [15], back: [14, 15], half: [3, 2.8] },
  },
  watch: {
    name: 'wristwatch',
    sexes: ['m', 'f'],
    share: { m: 35, f: 35 },
    carried: 'watch',
  },
  backpack: {
    name: 'backpack',
    sexes: ['m', 'f'],
    share: { m: 12, f: 12 },
    layers: [
      { kind: 'mark', at: [-0.78, 0.78], rows: [15, 16, 17, 18, 19], ink: 'accent:2' },
    ],
    carried: 'backpack',
  },
  tote: {
    name: 'tote bag',
    sexes: ['m', 'f'],
    share: { m: 4, f: 10 },
    carried: 'tote',
  },
} as const satisfies Readonly<Record<string, Accessory>>;
export type AccessoryId = keyof typeof ACCESSORIES;
export const ACCESSORY_IDS: readonly AccessoryId[] = Object.keys(ACCESSORIES) as AccessoryId[];
export const accessoryOf = (id: AccessoryId): Accessory => ACCESSORIES[id];
