import type { Shape } from './scale-measure';

/**
 * The scale every placed sprite is checked against (docs/POLISH.md, "Scale"; judge item A4).
 * Across: 1 tile = 1 m (the eye reads the 32x16 diamond as a metre; the old 0.5 m made a 12 m bus
 * look 28 m). The reference is the person as drawn: the standing chibi with hair is PERSON_PX = 28 px
 * for 1.75 m, so the street is drawn at STREET_PX_PER_M = 16 px per metre and checked in visible
 * person heights (a bus about 7.7 people long, a shelter 1.35 people tall). The interior entries
 * still use PX_PER_M = 20 px per metre, the heights measured in the earlier pass.
 * `px` is the height above the floor; `tolerance` allows for pixel-art rounding and, for round
 * things measured from the footprint centre, their own depth. `pad` is the deliberate overhang of
 * a sprite past its footprint columns (a tree canopy); its anchor x is then h * 16 + pad.
 */

export const PX_PER_M = 20;
export const TILE_M = 1;
/** A standing person (1.75 m) as drawn on screen (the chibi with hair), px: the unit the street is drawn in. */
export const PERSON_PX = 28;
/** The street's vertical scale: PERSON_PX / 1.75 m. */
export const STREET_PX_PER_M = PERSON_PX / 1.75;
/** On-screen length of one tile edge, px (a 2:1 step of 16 across and 8 down). */
export const TILE_EDGE_PX = Math.hypot(16, 8);

/** Vehicle footprints in tiles (length along x, width along y) at 1 m per tile; traffic.ts uses these. */
export const STREET_SIZE = {
  bus: [12, 2.5],
  van: [5.5, 2],
  taxi: [4.5, 1.8],
  sweeper: [3.6, 1.6],
  bike: [2.2, 0.7],
} as const satisfies Record<string, readonly [number, number]>;

export interface ScaleEntry {
  readonly sprite: string;
  readonly what: string;
  /** Footprint in tiles (along x, along y). */
  readonly w: number;
  readonly h: number;
  readonly shape: Shape;
  /** Real height in metres. */
  readonly metres: number;
  readonly px: number;
  readonly tolerance: number;
  /** Px a sprite deliberately overhangs its footprint columns on each side (anchor x = h * 16 + pad). */
  readonly pad?: number;
}

const e = (sprite: string, what: string, w: number, h: number, shape: Shape, metres: number, tolerance = 4): ScaleEntry => ({
  sprite,
  what,
  w,
  h,
  shape,
  metres,
  px: Math.round(metres * PX_PER_M),
  tolerance: shape === 'round' ? tolerance + 4 : tolerance,
});

/** A street entry: the same as e() but at the street's STREET_PX_PER_M. */
const street = (sprite: string, what: string, w: number, h: number, shape: Shape, metres: number, tolerance = 4): ScaleEntry => ({
  ...e(sprite, what, w, h, shape, metres, tolerance),
  px: Math.round(metres * STREET_PX_PER_M),
});

export const SCALE_SPEC: readonly ScaleEntry[] = [
  e('iso-wall-x', 'back wall (2.7 m), along x', 1, 0, 'box', 2.7, 2),
  e('iso-window-x', 'back wall with window', 1, 0, 'box', 2.7, 2),
  e('iso-desk', 'desk 1.5 x 0.5 m, top 0.75 m, monitor to 1.25 m', 3, 1, 'box', 1.25),
  e('iso-boss-desk', 'executive desk, top 0.8 m + desk set', 3, 1, 'box', 0.9),
  e('iso-chair', 'office chair, seat 0.45 m, back 1.05 m', 1, 1, 'round', 1.05),
  e('iso-chair-meeting', 'meeting chair, back 1.0 m', 1, 1, 'round', 1.0),
  e('iso-chair-kitchen', 'wooden chair, back 0.95 m', 1, 1, 'round', 0.95),
  e('iso-meeting-table', 'meeting table 1 x 1 m, 0.75 m', 2, 2, 'box', 0.75, 2),
  e('iso-meeting-table-long', 'meeting table 1.5 x 0.5 m, 0.75 m', 3, 1, 'box', 0.75, 2),
  e('iso-kitchen-table', 'round table, 0.75 m', 2, 2, 'box', 0.75, 2),
  e('iso-canteen-table', 'canteen table 0.75 m + trays', 3, 1, 'box', 0.85),
  e('iso-canteen-bench', 'bench seat 0.45 m', 3, 1, 'box', 0.45, 2),
  e('iso-cafe-table-2', 'café table, top 0.75 m', 2, 1, 'box', 0.75),
  e('iso-cafe-table-3', 'café table, top 0.75 m', 3, 1, 'box', 0.75),
  e('iso-bookshelf', 'bookshelf 2.0 x 0.5 x 1.9 m', 4, 1, 'box', 1.9),
  e('iso-cabinet', 'filing cabinet 1.4 m', 1, 2, 'box', 1.4),
  e('iso-server-rack', 'server rack 2.0 m', 1, 2, 'box', 2.0),
  e('iso-archive', 'archive cupboard 1.15 m', 3, 1, 'box', 1.15),
  e('iso-sofa', 'sofa, back 0.95 m', 3, 1, 'box', 0.95),
  e('iso-armchair', 'armchair, back 1.0 m', 1, 1, 'box', 1.0),
  e('iso-vending', 'vending machine 1.85 m', 1, 1, 'box', 1.85),
  e('iso-fridge', 'fridge 1.85 m', 1, 1, 'box', 1.85),
  e('iso-water-cooler', 'water cooler 1.3 m with bottle', 1, 1, 'round', 1.3),
  e('iso-coffee-counter', 'counter 0.9 m + wall shelf to 1.75 m', 4, 1, 'box', 1.75),
  e('iso-kiosk', 'kiosk counter 1.1 m', 3, 1, 'box', 1.1),
  e('iso-reception-desk', 'reception counter 1.05 m', 3, 1, 'box', 1.05),
  e('iso-mail', 'pigeonhole unit 1.65 m', 2, 1, 'box', 1.65),
  e('iso-printer', 'printer on a stand 1.0 m', 2, 1, 'box', 1.0),
  e('iso-pingpong', 'ping-pong table 0.76 m', 3, 2, 'box', 0.76, 2),
  e('iso-arcade', 'arcade cabinet 1.9 m', 1, 1, 'box', 1.9),
  e('iso-easel', 'whiteboard on a stand 1.9 m', 3, 1, 'box', 1.9),
  e('iso-coatrack', 'coat rack 1.75 m', 1, 1, 'round', 1.75),
  e('iso-floor-lamp', 'floor lamp 1.7 m', 1, 1, 'round', 1.7),
  e('iso-plant', 'large floor plant 1.8 m', 1, 1, 'round', 1.8),
  e('iso-plant-3', 'floor plant 1.4 m', 1, 1, 'round', 1.4),
  e('iso-lounger', 'sun lounger, back 0.8 m', 1, 2, 'box', 0.8),
  e('iso-terrace-table', 'terrace table with parasol 2.5 m', 1, 1, 'round', 2.4),
  // Street: 1 tile = 1 m, STREET_PX_PER_M (16) px per metre up, heights in visible persons (PERSON_PX).
  street('iso-taxi', 'car 4.5 x 1.8 x 1.5 m (roof 24 px); measured at the north corner, where the set-back cabin shows 0.95 m', 4.5, 1.8, 'box', 0.95, 2),
  street('iso-van', 'van 5.5 x 2 x 2.4 m', 5.5, 2, 'box', 2.4, 2),
  street('iso-bus', 'bus 12 x 2.5 x 3.2 m', 12, 2.5, 'box', 3.2, 3),
  street('iso-sweeper', 'street sweeper 3.6 x 1.6 m, hopper 1.9 m at the north corner (cab 2.2 m)', 3.6, 1.6, 'box', 1.9, 3),
  street('iso-bike', 'cargo bike 2.2 x 0.7 m with its courier, helmet at 1.7 m', 2.2, 0.7, 'box', 1.7, 3),
  street('iso-bus-stop', 'bus shelter 3 x 1.5 m, 1.35 persons tall', 3, 1.5, 'box', 2.4, 3),
  street('iso-streetlamp', 'street lamp, a 5 m column, head at about 2.9 persons', 1, 1, 'round', 5.3, 4),
  street('iso-bin-street', 'litter bin, half a person', 1, 1, 'round', 0.875, 1),
  street('iso-bollard', 'garden bollard light 0.9 m', 1, 1, 'round', 0.9, 2),
  street('iso-garden-lamp', 'plaza lamp, a 3.2 m post with a lantern', 1, 1, 'round', 3.35, 3),
  street('iso-bus-flag', 'bus-stop flag on a 2.8 m pole', 1, 1, 'round', 2.8, 3),
  { ...street('iso-tree', 'street tree, about 3.8 persons', 1, 1, 'round', 6.6), pad: 24 },
  { ...street('iso-tree-b', 'street tree, second canopy', 1, 1, 'round', 6.6), pad: 24 },
  { ...street('iso-tree-blossom', 'street tree in blossom', 1, 1, 'round', 6.6), pad: 24 },
  { ...street('iso-tree-bare', 'street tree, bare (winter)', 1, 1, 'round', 6.6), pad: 24 },
  street('iso-tree-pit', 'tree pit grate set in the paving', 1, 1, 'box', 0.1, 2),
];
