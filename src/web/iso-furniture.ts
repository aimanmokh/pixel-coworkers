import type { Dir, Furniture, FurnitureKind, Room } from '../core/office';
import type { Recolor } from './atlas';
import { pieceLook } from '../core/catalog';
import type { LookChoice } from '../core/catalog-looks';
import { rotatedSize } from '../core/layout-doc/orient';
import { isPieceKind } from '../core/pieces';
import { SPRITES } from './sprites/index';
import { PALETTE } from './sprites/palette';

/**
 * Which sprite draws a piece of furniture: the catalog's look for the side its front faces after its
 * turn (src/core/catalog-looks.ts), so turned pieces show their back or side, and the chair family
 * and painter's depth of the chairs that come with tables and desks.
 */

/** Kinds drawn by their own code, not as one sprite chosen by facing (iso.ts podItems, room decals). */
const OWN_DRAWING: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>(['pod', 'whiteboard', 'pergola']);

/**
 * How a piece looks from where the camera stands (catalog pieceLook): the sprite for the side its
 * front faces after its turn, mirrored when that side is drawn from its partner.
 */
export function furnitureLook(f: Furniture): LookChoice | undefined {
  if (!isPieceKind(f.kind) || OWN_DRAWING.has(f.kind)) return undefined;
  const rot = f.rot ?? 0;
  const [w, h] = rotatedSize(f.rect.w, f.rect.h, rot);
  return pieceLook({ kind: f.kind, x: f.rect.x, y: f.rect.y, w, h, ...(rot ? { rot } : {}) });
}

/** The sprite for a piece of furniture, or undefined when it is not drawn as one sprite. */
export function furnitureSprite(f: Furniture): string | undefined {
  if (f.kind === 'pod') return f.rect.w === 5 ? 'iso-pod5-back' : 'iso-round-pod-back';
  return furnitureLook(f)?.sprite;
}

/** A light swap of palette keys as a recolour of one sprite: each key takes its partner's colour (after `base`). */
function lightRecolor(sprite: string, swap: Readonly<Record<string, string>>, base: Recolor = {}): Recolor {
  const palette = SPRITES.get(sprite)?.palette ?? PALETTE;
  const colour = (k: string): string | undefined => base[k] ?? palette[k];
  const swapped = Object.entries(swap).flatMap(([k, to]) => {
    const c = colour(to);
    return c ? [[k, c] as const] : [];
  });
  return { ...base, ...Object.fromEntries(swapped) };
}

export interface TurnedLook {
  readonly flip: true;
  readonly recolor: Recolor;
  readonly recolorKey: string;
  /** The mirrored anchor lands one pixel left of the north corner: shift right by one. */
  readonly dx: number;
}

/**
 * Pieces drawn from a sprite mirrored (a turned piece, a filing row end-on to the camera). A mirror
 * swaps the axes but also the light, so the lit and shaded side faces swap back (the look's light
 * swap, applied over any `base` recolour such as a desk's white finish).
 */
export function turnedLook(f: Furniture, base?: Recolor): TurnedLook | undefined {
  const look = furnitureLook(f);
  if (!look?.flip) return undefined;
  return { flip: true, recolor: look.light ? lightRecolor(look.sprite, look.light, base) : { ...base }, recolorKey: `turned-${look.sprite}`, dx: 1 };
}

/** Which way a run of segments is laid in its own sprite (before any mirror). */
const RUN_AXIS: Readonly<Record<string, 'x' | 'y'>> = { 'iso-glass': 'y', 'iso-bench': 'x', 'iso-cabinet': 'y', 'iso-cabinet-back': 'x' };

export function runAxis(sprite: string): 'x' | 'y' {
  return RUN_AXIS[sprite] ?? 'x';
}

/** A desk's clutter follows the view drawn: the back-to-back spots when we see the monitor's back. */
export function deskView(f: Furniture): 'desk' | 'deskBack' {
  return furnitureSprite(f) === 'iso-desk-back' ? 'deskBack' : 'desk';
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
