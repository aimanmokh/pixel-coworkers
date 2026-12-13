import type { Dir, Furniture, FurnitureKind, Room } from '../core/office';
import type { Recolor } from './atlas';

/**
 * Which sprite draws a piece of furniture. Pieces that turn (bookcases, lockers, sofas, TVs) pick
 * their facing from their footprint: long along x faces +y, long along y faces +x; tables pick the
 * drawing that matches their size.
 */

const FIXED: Partial<Record<FurnitureKind, string>> = {
  desk: 'iso-desk',
  deskBack: 'iso-desk-back',
  plant: 'iso-plant',
  cabinet: 'iso-cabinet',
  rack: 'iso-server-rack-y',
  bossDesk: 'iso-boss-desk',
  coffee: 'iso-coffee-counter',
  shelf: 'iso-bookshelf',
  archive: 'iso-checkout-desk',
  mail: 'iso-mail',
  terminal: 'iso-terminal-flat',
  coatrack: 'iso-coatrack',
  printer: 'iso-printer',
  easel: 'iso-easel',
  fridge: 'iso-fridge',
  cooler: 'iso-water-cooler',
  dogbed: 'iso-dog-bed',
  armchair: 'iso-armchair',
  pingpong: 'iso-pingpong',
  arcade: 'iso-arcade',
  beanbag: 'iso-beanbag',
  vending: 'iso-vending',
  roundTable: 'iso-kitchen-table',
  terraceTable: 'iso-terrace-table',
  lounger: 'iso-lounger',
  planter: 'iso-planter',
  floorLamp: 'iso-floor-lamp',
  bookstack: 'iso-bookstack-decor',
  sofaBack: 'iso-sofa-back',
  rug: 'iso-rug',
  credenza: 'iso-credenza',
  coolingCabinet: 'iso-cooling-cabinet',
  sortingCounter: 'iso-sorting-counter',
  mailDesk: 'iso-checkout-desk',
  parcels: 'iso-parcels-pile',
  mat: 'iso-door-mat',
  umbrellaStand: 'iso-umbrella-stand',
  bin: 'iso-bin',
  recycleBins: 'iso-bins-recycle',
  archiveRow: 'iso-archive-row',
  drawingDesk: 'iso-drawing-desk',
  materialShelf: 'iso-material-shelf',
  bistroTable: 'iso-bistro-table',
  studyDesk: 'iso-study-desk',
  huddleTable: 'iso-huddle-table',
};

const alongY = (f: Furniture): boolean => f.rect.h > f.rect.w;

function tableSprite(f: Furniture): string {
  const { w, h } = f.rect;
  if (w === 6) return 'iso-boardroom-table';
  if (w === 3 && h === 1) return 'iso-meeting-table-long';
  if (w === 2 && h === 1) return 'iso-meeting-table-2x1';
  return 'iso-meeting-table';
}

/** The sprite for a piece of furniture, or undefined when it is not drawn as one sprite. */
export function furnitureSprite(f: Furniture): string | undefined {
  switch (f.kind) {
    case 'table':
      return tableSprite(f);
    case 'canteenTable':
      return f.rect.w === 2 ? 'iso-cafe-table-2' : 'iso-cafe-table-3';
    case 'sofa':
      return alongY(f) ? 'iso-sofa-side' : 'iso-sofa';
    case 'bookcase':
      return alongY(f) ? 'iso-bookcase-side' : 'iso-bookcase';
    case 'lockers':
      return alongY(f) ? 'iso-lockers-side' : 'iso-lockers';
    case 'tvStand':
      if (f.rect.h === 3) return 'iso-boardroom-display';
      return alongY(f) ? 'iso-tv-stand' : 'iso-tv-stand-y';
    case 'coffeeTable':
      return alongY(f) ? 'iso-coffee-table-y' : 'iso-coffee-table';
    case 'logoWall':
      return f.rect.w === 5 ? 'iso-logo-wall-5' : f.rect.w === 4 ? 'iso-logo-wall' : 'iso-logo-wall-3';
    case 'reception':
      return f.rect.w === 4 ? 'iso-reception-counter' : 'iso-reception-desk';
    case 'kiosk':
      return f.rect.w === 3 ? 'iso-kiosk' : 'iso-checkin-kiosk';
    case 'pod':
      return f.rect.w === 5 ? 'iso-pod5-back' : 'iso-round-pod-back';
    default:
      return FIXED[f.kind];
  }
}

/**
 * Pieces drawn from their x-long sprite mirrored, for a footprint long along y (a filing row end-on
 * to the camera). A mirror swaps the axes but also the light, so the lit and shaded side faces swap
 * back; the mirrored anchor lands one pixel left of the north corner, so it shifts right by one.
 */
const TURNED: Partial<Record<FurnitureKind, Recolor>> = { archiveRow: { h: '#a3aebb', i: '#cfd6de' } };

export function turnedLook(f: Furniture): { flip: true; recolor: Recolor; recolorKey: string; dx: number } | undefined {
  const recolor = TURNED[f.kind];
  if (!recolor || !alongY(f)) return undefined;
  return { flip: true, recolor, recolorKey: `turned-${f.kind}`, dx: 1 };
}

/** One chair family per room: executive chairs in the boardroom, wooden chairs in the studio and outdoors, task chairs elsewhere. */
export function chairFamily(room: Room | undefined): string {
  const name = room?.name.toLowerCase() ?? '';
  if (/board|boss/.test(name)) return 'iso-chair-exec';
  if (/huddle|lobby|meeting/.test(name)) return 'iso-chair-meeting';
  if (/terrace|studio|lounge|canteen|café|cafe|library/.test(name)) return 'iso-chair-kitchen';
  return 'iso-chair';
}

/**
 * Painter's depth of a chair at tile (x, y). Seen from behind (its sitter faces away, up the screen)
 * the backrest stands between the camera and the sitter, so it is drawn just after them (a sitter
 * is drawn at x + y + 1); seen from the front it is drawn before them.
 */
export function chairDepth(x: number, y: number, back: boolean): number {
  return x + y + (back ? 1.15 : 0.2);
}

/** The boss chair while the boss is out walking: left pushed back from the desk (tiles along y), so the empty chair reads as on purpose. */
export function bossChairShift(bossOnFoot: boolean): number {
  return bossOnFoot ? -0.3 : 0;
}

/**
 * How a chair facing `face` is drawn. Chairs have a back view (frame 0: backrest on the +y side,
 * the sitter faces up the screen) and a front view (frame 1: backrest on the -y side). Chairs with
 * four frames have real side views (frame 2 faces +x, backrest on the -x side; frame 3 faces -x,
 * backrest on the +x side), lit from the top left; two-frame chairs are mirrored for side seats
 * instead. `back` is true when the backrest stands between the camera and the sitter.
 */
export function chairPose(face: Dir, frames = 2): { frame: number; flip: boolean; back: boolean } {
  if (face === 'up') return { frame: 0, flip: false, back: true };
  if (face === 'left') return frames >= 4 ? { frame: 3, flip: false, back: true } : { frame: 0, flip: true, back: true };
  if (face === 'right') return frames >= 4 ? { frame: 2, flip: false, back: false } : { frame: 1, flip: true, back: false };
  return { frame: 1, flip: false, back: false };
}

/** Open-air chairs are powder-coated aluminium to match the bistro tables, not indoor honey wood. */
const ALUMINIUM: Recolor = { m: '#d9dee4', n: '#b9c1ca', p: '#8e98a5', q: '#5c6573' };

/** A recolour for the chairs of a room, if its chairs are not the family's own finish. */
export function chairRecolor(room: Room | undefined): Recolor | undefined {
  return room?.outdoor ? ALUMINIUM : undefined;
}
