import { Canvas, FACES, type Faces, type Key } from './iso-model';

/**
 * Back views for the editor's 4-way turns (docs/EDITOR.md, "Facing and sprites"), drawn with the
 * shared modeller in the kit's materials. Every model is the piece turned 180: its back panel is
 * the +y face the camera sees, its end panel the +x face, and what stands on it (a monitor, a lamp,
 * books) is seen from behind. Mirrored at draw time they also give the -x facing.
 */

export const PX = 1 / 16;
export const OAK = FACES.oak;
export const WALNUT = FACES.walnut;
export const STEEL = FACES.steel;
export const LIGHT = FACES.light;
export const DARK = FACES.dark;
export const CREAM = FACES.cream;
export const TEAL = FACES.teal;
export const SKY = FACES.sky;
export const SLATE: Faces = { top: 'j', left: 'k', right: 'l' };
export const PALE: Faces = { top: 'a', left: 'b', right: 'c' };
export const WARM: Faces = { top: 'b', left: 'c', right: 'd' };
export const LAVENDER = FACES.lavender;
export const SCARLET: Faces = { top: 'u', left: 'v', right: 'w' };
export const SCREEN_BACK: Faces = { top: 'k', left: 'l', right: 'O' };

/** One step darker in the same ramp: seams on a face. */
const DARKER: Readonly<Record<string, Key>> = {
  a: 'b', b: 'c', c: 'd', d: 'e', g: 'h', h: 'i', i: 'j', j: 'k', k: 'l', m: 'n', n: 'p', p: 'q', r: 's', s: 't',
  u: 'v', v: 'w', x: 'y', y: 'z', A: 'B', B: 'C', D: 'E', E: 'F', G: 'H', H: 'I', C: 'o', F: 'o', I: 'o', l: 'O', q: 'o', t: 'O', w: 'o',
};
export const darker = (k: Key): Key => DARKER[k] ?? k;

/** Draw on a separate layer with its own outline, then lay it over (props on tops get their own O). */
export function layer(c: Canvas, draw: (t: Canvas) => void): void {
  const t = new Canvas(c.width, c.height, c.ox, c.oy);
  draw(t);
  t.outline();
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (t.get(x, y) !== '.') c.set(x, y, t.get(x, y));
}

/** The body of a back view: optional legs, a box from z0 to z1 inset in depth, seams down its back every tile. */
export interface Body {
  readonly len: number;
  readonly z1: number;
  readonly faces: Faces;
  /** Depth extent inside the footprint (the front was at the far side, y0, before the turn). */
  readonly y0?: number;
  readonly y1?: number;
  /** Raised on legs this many px (leg colour = the body's +x tone). */
  readonly legs?: number;
  /** A slab on top, overhanging a little (a worktop seen from behind). */
  readonly top?: Faces;
  /** Seams every `seam` tiles down the back (0: none). */
  readonly seam?: number;
  /** Horizontal rails on the back at these heights. */
  readonly rails?: readonly number[];
}

export function body(c: Canvas, b: Body): void {
  const y0 = b.y0 ?? 0.15;
  const y1 = b.y1 ?? 0.85;
  const z0 = b.legs ?? 0;
  if (b.legs) for (const x of [0.12, b.len - 0.2]) for (const y of [y0 + 0.05, y1 - 0.13]) c.box(x, y, x + 0.08, y + 0.08, 0, b.legs, { top: b.faces.right, left: b.faces.right, right: darker(b.faces.right) });
  const zb = b.top ? b.z1 - 2 : b.z1;
  c.box(0.06, y0, b.len - 0.06, y1, z0, zb, b.faces);
  const seam = darker(b.faces.left);
  if (b.seam) for (let a = b.seam; a < b.len - 0.1; a += b.seam) c.sideBand(y1, a, a + PX, z0 + 1, zb - 1, seam);
  for (const z of b.rails ?? []) c.sideBand(y1, 0.06, b.len - 0.06, z, z + 1, seam);
  if (!b.legs) c.sideBand(y1, 0.06, b.len - 0.06, 0, 2, darker(seam));
  if (b.top) c.box(0.02, y0 - 0.04, b.len - 0.02, y1 + 0.04, b.z1 - 2, b.z1, b.top);
}

/** A screen or monitor seen from behind: a dark shell on a stand, a vent grille. */
export function screenBack(c: Canvas, x0: number, x1: number, y: number, z0: number, z1: number): void {
  layer(c, (t) => {
    const mid = (x0 + x1) / 2;
    t.box(mid - 0.06, y - 0.02, mid + 0.06, y + 0.06, z0, z0 + Math.max(3, Math.round((z1 - z0) / 3)), SLATE);
    t.box(x0, y, x1, y + 0.1, z0 + 2, z1, SCREEN_BACK);
    for (let z = z0 + 5; z < z1 - 2; z += 2) t.sideBand(y + 0.1, mid - 0.2, mid + 0.2, z, z + 1, 'k');
  });
}

/** A brass desk lamp seen from behind: base, stem, shade. */
export function lamp(c: Canvas, x: number, y: number, z: number, shade: Faces = FACES.mustard): void {
  layer(c, (t) => {
    t.box(x - 0.08, y - 0.08, x + 0.08, y + 0.08, z, z + 1, FACES.mustard);
    t.box(x - 0.02, y - 0.02, x + 0.02, y + 0.02, z + 1, z + 9, FACES.mustard);
    t.box(x - 0.12, y - 0.1, x + 0.12, y + 0.1, z + 8, z + 12, shade);
  });
}

/** A row of book spines seen from the top edge only (books on a shelf seen over a back panel). */
export function bookTops(c: Canvas, x0: number, x1: number, y: number, z: number): void {
  const keys: readonly Key[] = ['E', 'y', 'B', 'H', 'c', 's', 'K', 'N'];
  layer(c, (t) => {
    let i = 0;
    for (let a = x0; a < x1 - 0.1; a += 0.16 + (i % 3) * PX) {
      const k = keys[(i * 5) % keys.length]!;
      t.box(a, y, a + 0.12, y + 0.4, z, z + 2 + (i % 3), { top: k, left: darker(k), right: darker(darker(k)) });
      i++;
    }
  });
}
