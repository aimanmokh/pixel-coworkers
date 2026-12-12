import type { Furniture, FurnitureKind } from '../core/office';

/**
 * Where pictures, posters and the clock hang on the back wall: only where they can be seen. A
 * picture behind a bookshelf or a plant is a picture nobody sees (and its frame peeks out as a
 * stray line), so a column is hidden when anything above desk height stands against the wall
 * there, or something tall stands one row in front.
 */

/** Pieces tall enough to hide a picture from one row in front. */
const TALL: ReadonlySet<FurnitureKind> = new Set(['cabinet', 'lockers', 'bookcase', 'shelf', 'fridge', 'vending', 'archiveRow', 'materialShelf', 'coolingCabinet', 'rack', 'plant', 'floorLamp', 'coatrack', 'arcade']);
/** Flat on the floor or below a picture's frame (about desk height): never in the way. */
const LOW: ReadonlySet<FurnitureKind> = new Set(['rug', 'whiteboard', 'desk', 'deskBack', 'terminal', 'coffee', 'sortingCounter', 'credenza', 'table', 'studyDesk', 'bossDesk', 'sofa', 'sofaBack', 'coffeeTable', 'beanbag', 'dogbed', 'parcels', 'drawingDesk', 'reception', 'mail', 'printer', 'archive']);

const covers = (f: Furniture, x: number, y: number): boolean => x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h;

/** Is the back-wall column x (back row `row`) hidden behind furniture? */
export function artHidden(furniture: readonly Furniture[], x: number, row: number): boolean {
  return furniture.some((f) => (!LOW.has(f.kind) && covers(f, x, row)) || (TALL.has(f.kind) && covers(f, x, row + 1)));
}

/** Free columns from `from` to `to` (exclusive), left to right, at least `gap` apart. */
export function artColumns(from: number, to: number, free: (x: number) => boolean, gap: number): number[] {
  const out: number[] = [];
  for (let x = from; x < to; x++) {
    const last = out.at(-1);
    if ((last === undefined || x - last >= gap) && free(x)) out.push(x);
  }
  return out;
}
