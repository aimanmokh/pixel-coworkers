import type { Shape } from './scale-measure';

/**
 * The scale every placed sprite is checked against (docs/POLISH.md, "Scale").
 * Across: 1 tile = 0.5 m (a chair, a person's footprint, the depth of a desk).
 * Up: 20 px per metre. `px` is the height above the floor; `tolerance` allows for pixel-art
 * rounding and, for round things measured from the footprint centre, their own depth.
 */

export const PX_PER_M = 20;
export const TILE_M = 0.5;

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
  e('iso-bookshelf', 'bookshelf 2.5 x 0.5 x 1.9 m', 5, 1, 'box', 1.9),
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
  e('iso-taxi', 'car 4.5 x 1.8 x 1.5 m; the north corner shows the body (beltline 0.85 m)', 9, 3.6, 'box', 0.85, 2),
  e('iso-van', 'van 5 x 2 x 2.2 m', 10, 4, 'box', 2.2, 2),
  e('iso-bus', 'bus 12 x 2.5 x 3.1 m body (+ roof unit)', 24, 5, 'box', 3.1, 2),
  e('iso-bus-stop', 'bus shelter 3 x 1.5 x 2.5 m', 6, 3, 'box', 2.5, 2),
  e('iso-streetlamp', 'street lamp 4.5 m', 1, 1, 'round', 4.5),
  e('iso-tree', 'street tree 4.3 m', 1, 1, 'round', 4.3),
  e('iso-bin-street', 'litter bin 0.9 m', 1, 1, 'round', 0.9),
];
