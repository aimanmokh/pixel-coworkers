import type { Dir } from '../../core/office';
import type { PackAnim, PackAnimId, PackDir, SpritePackDef } from '../../core/sprite-pack';
import type { Pose } from '../person';
import { hash } from './look';
import { fallbackChain, playsOnce, type Anim } from './poses';

/**
 * Pure frame maths for third-party character packs (docs/SPRITE-PACKS.md): which animation a
 * pose gets, which rectangle of which sheet, mirroring, scale and where the head ends up.
 */

/** Height of Pixel Coworkers' own people, which a pack fits by default. */
export const BUILT_IN_HEIGHT = 32;

export interface FrameRect {
  readonly sheet: string;
  readonly sx: number;
  readonly sy: number;
  readonly w: number;
  readonly h: number;
  readonly flip: boolean;
}

export interface SheetSize {
  readonly w: number;
  readonly h: number;
}

/** The first animation in Pixel Coworkers' fallback chain that the pack draws (always ends at idle). */
export function packAnimFor(def: SpritePackDef, wanted: Anim): PackAnimId {
  return fallbackChain(wanted).find((a): a is PackAnimId => def.anims[a as PackAnimId] !== undefined) ?? 'idle';
}

/** Facing -> sheet row; SW / NW mirror SE / NE unless the pack draws them (matches people/poses facingOf). */
function rowFor(anim: PackAnim, dir: Dir): { row: number; flip: boolean } {
  const want: Readonly<Record<Dir, readonly [PackDir, 'se' | 'ne']>> = { right: ['se', 'se'], down: ['sw', 'se'], up: ['ne', 'ne'], left: ['nw', 'ne'] };
  const [drawn, mirrorOf] = want[dir];
  const row = anim.rows[drawn];
  return row !== undefined ? { row, flip: false } : { row: anim.rows[mirrorOf], flip: drawn !== mirrorOf };
}

export function packFrame(def: SpritePackDef, variant: number, animId: PackAnimId, dir: Dir, frame: number): FrameRect {
  const anim = def.anims[animId] ?? def.anims.idle;
  const v = def.variants[((variant % def.variants.length) + def.variants.length) % def.variants.length]!;
  const { row, flip } = rowFor(anim, dir);
  const col = anim.col + v.colOffset + (((frame % anim.frames) + anim.frames) % anim.frames);
  return { sheet: (v.sheet ?? anim.sheet)!, sx: col * def.frameWidth, sy: (row + v.rowOffset) * def.frameHeight, w: def.frameWidth, h: def.frameHeight, flip };
}

/** Each session always gets the same person from the pack. */
export function variantIndex(def: SpritePackDef, sid: string): number {
  return hash(`${sid}:pack`) % def.variants.length;
}

/** Walking follows the step, a walk shown standing holds still, one-shots hold their last frame, the rest loop. */
export function frameIndex(p: Pose, animId: PackAnimId, anim: PackAnim, ticks: () => number): number {
  if (p.moving) return p.step % anim.frames;
  if (animId === 'walk' || animId === 'carry-box') return 0;
  const t = ticks();
  return playsOnce(animId) ? Math.min(t, anim.frames - 1) : t % anim.frames;
}

/** World pixels per sheet pixel: the user's override, else the pack's hint, else the built-in height. */
export function packScale(def: SpritePackDef, override?: number): number {
  return override ?? def.scale ?? BUILT_IN_HEIGHT / def.frameHeight;
}

/** How far above the feet speech bubbles and tags sit (the built-in people give 30). */
export function packHeadLift(def: SpritePackDef, scale: number): number {
  return Math.max(8, Math.round(def.anchor.y * scale) - 1);
}

function fits(def: SpritePackDef, anim: PackAnim, sizes: ReadonlyMap<string, SheetSize>): boolean {
  const rows = Object.values(anim.rows);
  return def.variants.every((v) => {
    const size = sizes.get((v.sheet ?? anim.sheet)!);
    if (!size) return false;
    const right = (anim.col + v.colOffset + anim.frames) * def.frameWidth;
    const bottom = (Math.max(...rows) + v.rowOffset + 1) * def.frameHeight;
    return right <= size.w && bottom <= size.h;
  });
}

/** Drop animations whose frames run off their sheet; null when idle or walk does. */
export function fitAnims(def: SpritePackDef, sizes: ReadonlyMap<string, SheetSize>): SpritePackDef | null {
  const kept = Object.fromEntries(Object.entries(def.anims).filter(([, a]) => a !== undefined && fits(def, a, sizes))) as Partial<Record<PackAnimId, PackAnim>>;
  if (!kept.idle || !kept.walk) return null;
  return { ...def, anims: { ...kept, idle: kept.idle, walk: kept.walk } };
}
