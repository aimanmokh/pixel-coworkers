import type { Dir } from './office';
import type { PieceKind } from './pieces';

/**
 * How each kind of piece looks from each side: the sprites for its front facing +y (`front`), +x
 * (`right`), -y (`back`) and -x (`left`), by footprint (docs/EDITOR.md, "Facing and sprites").
 * A missing side is drawn from its mirror partner (front <-> right, back <-> left), flipped, with
 * the `light` key swap so the lit and shaded faces stay lit from the top-left; a missing back is a
 * stand-in (`fallback`), listed as wanted art.
 */

export interface Look {
  readonly front?: string;
  readonly right?: string;
  readonly back?: string;
  readonly left?: string;
  /** Round or square-symmetric: one sprite for every turn, never mirrored. */
  readonly symmetric?: boolean;
  /** Lettering or a handed shape: never mirrored. */
  readonly noMirror?: boolean;
  /** Palette keys swapped when the sprite is drawn mirrored (the +y face's tone <-> the +x face's). */
  readonly light?: Readonly<Record<string, string>>;
}

/** Looks by unturned footprint ('3x1'; a turned-on-its-side size like '1x3' finds '3x1'), or '*' for every size. */
export type Looks = Readonly<Record<string, Look>>;

const all = (look: Look): Looks => ({ '*': look });
const sym = (front: string): Looks => all({ front, symmetric: true });
/** Two-sided pieces (tables, benches): the far side looks like the near one. */
const both = (front: string, light?: Look['light']): Look => ({ front, back: front, ...(light ? { light } : {}) });

/** Face-tone swaps for mirrored sprites, by material (FURNI_PALETTE ramps: the +y face, then the +x face). */
const OAK = { n: 'p', p: 'n' } as const;
const WALNUT = { s: 't', t: 's' } as const;
const STEEL = { i: 'j', j: 'i' } as const;
const TEAL = { B: 'C', C: 'B', s: 't', t: 's' } as const;
const SKY = { E: 'F', F: 'E' } as const;
const CREAM = { b: 'c', c: 'b' } as const;
const LIGHT = { h: 'i', i: 'h' } as const;

const SOFA: Look = { front: 'iso-sofa', back: 'iso-sofa-back', right: 'iso-sofa-side', light: TEAL };
const DESK: Look = { front: 'iso-desk', back: 'iso-desk-back', light: OAK };

export const LOOKS: Readonly<Record<PieceKind, Looks>> = {
  desk: all(DESK),
  deskBack: all(DESK),
  bossDesk: all({ front: 'iso-boss-desk', back: 'iso-boss-desk-back', light: WALNUT }),
  whiteboard: all({ front: 'iso-status-board', noMirror: true }),
  cabinet: all({ right: 'iso-cabinet', back: 'iso-cabinet-back', light: LIGHT }),
  shelf: all({ front: 'iso-bookshelf', back: 'iso-bookshelf-back', light: WALNUT }),
  terminal: all({ right: 'iso-terminal-flat', back: 'iso-terminal-back', light: OAK }),
  easel: all({ front: 'iso-easel', back: 'iso-easel-back', light: CREAM }),
  archive: all({ front: 'iso-checkout-desk', back: 'iso-checkout-desk-back', light: OAK }),
  coffee: all({ front: 'iso-coffee-counter', back: 'iso-coffee-counter-back', light: STEEL }),
  kiosk: { '1x1': { front: 'iso-checkin-kiosk', back: 'iso-checkin-kiosk-back', light: LIGHT }, '3x1': { front: 'iso-kiosk', back: 'iso-kiosk-back', light: LIGHT } },
  mail: all({ front: 'iso-mail', back: 'iso-mail-back', light: OAK }),
  printer: all({ front: 'iso-printer', back: 'iso-printer-back', light: CREAM }),
  coatrack: sym('iso-coatrack'),
  table: { '2x2': both('iso-meeting-table', OAK), '3x1': both('iso-meeting-table-long', OAK), '2x1': both('iso-meeting-table-2x1', OAK), '6x2': both('iso-boardroom-table', WALNUT) },
  roundTable: sym('iso-kitchen-table'),
  huddleTable: sym('iso-huddle-table'),
  pod: all({ front: 'iso-pod5-back', noMirror: true }),
  canteenTable: { '2x1': both('iso-cafe-table-2', OAK), '3x1': both('iso-cafe-table-3', OAK) },
  bistroTable: sym('iso-bistro-table'),
  studyDesk: all({ front: 'iso-study-desk', back: 'iso-study-desk-back', light: OAK }),
  terraceTable: sym('iso-terrace-table'),
  pingpong: all(both('iso-pingpong', SKY)),
  arcade: all({ front: 'iso-arcade', back: 'iso-arcade-back', light: { G: 'H', H: 'G' } }),
  rack: all({ right: 'iso-server-rack-y', back: 'iso-server-rack-back', light: { k: 'l', l: 'k' } }),
  reception: { '3x1': { front: 'iso-reception-desk', back: 'iso-reception-desk-back', light: OAK }, '4x1': { front: 'iso-reception-counter', back: 'iso-reception-counter-back', light: OAK } },
  sofa: all(SOFA),
  sofaBack: all(SOFA),
  coffeeTable: { '2x1': both('iso-coffee-table', OAK), '1x3': { right: 'iso-coffee-table-y', left: 'iso-coffee-table-y', light: OAK } },
  rug: sym('iso-rug'),
  pergola: all({ front: 'iso-pergola', noMirror: true }),
  lockers: all({ front: 'iso-lockers', right: 'iso-lockers-side', back: 'iso-lockers-back', light: SKY }),
  bookcase: all({ front: 'iso-bookcase', right: 'iso-bookcase-side', back: 'iso-bookcase-back', light: OAK }),
  tvStand: { '2x1': { front: 'iso-tv-stand-y', right: 'iso-tv-stand', back: 'iso-tv-stand-back', light: WALNUT }, '1x3': { right: 'iso-boardroom-display', back: 'iso-boardroom-display-back', light: WALNUT } },
  credenza: all({ front: 'iso-credenza', back: 'iso-credenza-back', light: WALNUT }),
  coolingCabinet: all({ front: 'iso-cooling-cabinet', back: 'iso-cooling-cabinet-back', light: LIGHT }),
  bench: all(both('iso-bench', OAK)),
  mailDesk: all({ front: 'iso-checkout-desk', back: 'iso-checkout-desk-back', light: OAK }),
  sortingCounter: all({ front: 'iso-sorting-counter', back: 'iso-sorting-counter-back', light: CREAM }),
  parcels: sym('iso-parcels-pile'),
  recycleBins: all({ front: 'iso-bins-recycle', back: 'iso-bins-recycle', light: SKY }),
  archiveRow: all({ front: 'iso-archive-row', back: 'iso-archive-row-back', light: LIGHT }),
  drawingDesk: all({ front: 'iso-drawing-desk', back: 'iso-drawing-desk-back', light: LIGHT }),
  materialShelf: all({ front: 'iso-material-shelf', back: 'iso-material-shelf-back', light: STEEL }),
  logoWall: { '3x1': { front: 'iso-logo-wall-3', back: 'iso-logo-wall-3-back', light: OAK }, '4x1': { front: 'iso-logo-wall', back: 'iso-logo-wall-back', light: OAK }, '5x1': { front: 'iso-logo-wall-5', back: 'iso-logo-wall-5-back', light: OAK } },
  armchair: all({ front: 'iso-armchair', back: 'iso-armchair-back', light: TEAL }),
  beanbag: sym('iso-beanbag'),
  lounger: all({ right: 'iso-lounger', back: 'iso-lounger-back', light: OAK }),
  vending: all({ front: 'iso-vending', back: 'iso-vending-back', light: { a: 'b', b: 'a' } }),
  fridge: all({ front: 'iso-fridge', back: 'iso-fridge-back', light: LIGHT }),
  cooler: sym('iso-water-cooler'),
  plant: sym('iso-plant'),
  planter: sym('iso-planter'),
  floorLamp: sym('iso-floor-lamp'),
  bookstack: sym('iso-bookstack-decor'),
  dogbed: sym('iso-dog-bed'),
  mat: all({ front: 'iso-door-mat', noMirror: true }),
  umbrellaStand: sym('iso-umbrella-stand'),
  bin: sym('iso-bin'),
};

/** The look of a kind at an unturned size. */
export function lookOf(kind: PieceKind, w: number, h: number): Look {
  const looks = LOOKS[kind];
  return looks[`${w}x${h}`] ?? looks[`${h}x${w}`] ?? looks['*'] ?? Object.values(looks)[0]!;
}

export interface LookChoice {
  readonly sprite: string;
  readonly flip: boolean;
  /** A stand-in (no sprite for this side yet): shown, and listed as wanted art. */
  readonly fallback: boolean;
  /** Palette key swaps for a mirrored sprite. */
  readonly light?: Readonly<Record<string, string>>;
}

const MIRROR: Readonly<Record<Dir, Dir>> = { down: 'right', right: 'down', up: 'left', left: 'up' };
const own = (l: Look, d: Dir): string | undefined => (d === 'down' ? l.front : d === 'right' ? l.right : d === 'up' ? l.back : l.left);

/** The sprite that draws a piece whose front faces `dir` (in the world frame). */
export function chooseLook(l: Look, dir: Dir): LookChoice {
  const plain = (sprite: string, fallback = false): LookChoice => ({ sprite, flip: false, fallback });
  const mirrored = (sprite: string, fallback = false): LookChoice => ({ sprite, flip: true, fallback, ...(l.light ? { light: l.light } : {}) });
  if (l.symmetric) return plain((l.front ?? l.right)!);
  const mine = own(l, dir);
  if (mine) return plain(mine);
  const partner = own(l, MIRROR[dir]);
  if (partner && !l.noMirror) return mirrored(partner);
  // No art for a side seen from behind: a front view with the right footprint stands in.
  const shape: Dir = dir === 'up' ? 'down' : dir === 'left' ? 'right' : dir;
  const near = own(l, shape);
  if (near) return plain(near, true);
  const far = own(l, MIRROR[shape])!;
  return l.noMirror ? plain(far, true) : mirrored(far, true);
}
