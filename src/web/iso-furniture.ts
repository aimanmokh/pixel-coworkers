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
  rack: 'iso-server-rack',
  bossDesk: 'iso-boss-desk',
  coffee: 'iso-coffee-counter',
  shelf: 'iso-bookshelf',
  archive: 'iso-checkout-desk',
  mail: 'iso-mail',
  terminal: 'iso-desk',
  coatrack: 'iso-coatrack',
  kiosk: 'iso-kiosk',
  printer: 'iso-printer',
  easel: 'iso-easel',
  fridge: 'iso-fridge',
  cooler: 'iso-water-cooler',
  dogbed: 'iso-dog-bed',
  armchair: 'iso-armchair',
  reception: 'iso-reception-desk',
  pingpong: 'iso-pingpong',
  arcade: 'iso-arcade',
  beanbag: 'iso-beanbag',
  vending: 'iso-vending',
  roundTable: 'iso-kitchen-table',
  terraceTable: 'iso-terrace-table',
  lounger: 'iso-lounger',
  planter: 'iso-bush-flower',
  floorLamp: 'iso-floor-lamp',
  bookstack: 'iso-bookstack-decor',
  sofaBack: 'iso-sofa-back',
  coffeeTable: 'iso-coffee-table',
  rug: 'iso-rug',
  credenza: 'iso-credenza',
  coolingCabinet: 'iso-cooling-cabinet',
  sortingCounter: 'iso-sorting-counter',
  parcels: 'iso-parcel-boxes',
  recycleBins: 'iso-bins-recycle',
  archiveRow: 'iso-archive-row',
  drawingDesk: 'iso-drawing-desk',
  materialShelf: 'iso-material-shelf',
  logoWall: 'iso-logo-wall',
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
      return f.rect.w === 2 ? 'iso-canteen-table-2' : 'iso-canteen-table';
    case 'sofa':
      return alongY(f) ? 'iso-sofa-side' : 'iso-sofa';
    case 'bookcase':
      return alongY(f) ? 'iso-bookcase-side' : 'iso-bookcase';
    case 'lockers':
      return alongY(f) ? 'iso-lockers-side' : 'iso-lockers';
    case 'tvStand':
      return alongY(f) ? 'iso-tv-stand' : 'iso-tv-stand-y';
    case 'pod':
      return f.rect.w === 5 ? 'iso-pod5-back' : 'iso-round-pod-back';
    default:
      return FIXED[f.kind];
  }
}

/** The bench that goes with a canteen table of this width. */
export const benchSprite = (w: number): string => (w === 2 ? 'iso-canteen-bench-2' : 'iso-canteen-bench');

/** One chair family per room: executive chairs in the boardroom, wooden chairs in the studio and outdoors, task chairs elsewhere. */
export function chairFamily(room: Room | undefined): string {
  const name = room?.name.toLowerCase() ?? '';
  if (/board/.test(name)) return 'iso-chair-exec';
  if (/huddle|lobby|meeting/.test(name)) return 'iso-chair-meeting';
  if (/terrace|studio|lounge|canteen|café|cafe/.test(name)) return 'iso-chair-kitchen';
  return 'iso-chair';
}

/**
 * Which frame of a chair to draw for a seat facing `face`, and whether the chair goes in front of
 * its sitter (its backrest is on the camera side). Chairs with four frames turn to face left and
 * right; older two-frame chairs show their front view for side seats.
 */
export function chairPose(face: Dir, frames: number): { frame: number; front: boolean } {
  if (face === 'up') return { frame: 0, front: true };
  if (frames >= 4 && face === 'right') return { frame: 2, front: false };
  if (frames >= 4 && face === 'left') return { frame: 3, front: true };
  return { frame: 1, front: false };
}

/** Open-air chairs are powder-coated aluminium to match the bistro tables, not indoor honey wood. */
const ALUMINIUM: Recolor = { m: '#d9dee4', n: '#b9c1ca', p: '#8e98a5', q: '#5c6573' };

/** A recolour for the chairs of a room, if its chairs are not the family's own finish. */
export function chairRecolor(room: Room | undefined): Recolor | undefined {
  return room?.outdoor ? ALUMINIUM : undefined;
}
