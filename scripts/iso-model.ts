/**
 * A tiny modeller for generated pixel sprites (docs/ART_STYLE.md): shapes are boxes in tile units
 * (x along +x, y along +y, z in px up), rasterised on the exact 2:1 grid so every edge steps 2
 * across and 1 down and every vertical edge is a straight column. One 1 px outline in O round the
 * silhouette, three-tone faces (top lightest, +y face middle, +x face darkest: light from the
 * top-left). Used by scripts/gen-*-sprites.ts; the output is the text sprite format of
 * src/web/sprites/format.ts with FURNI_PALETTE keys.
 */

export type Key = string;
export interface Faces {
  readonly top: Key;
  readonly left: Key;
  readonly right: Key;
}
export type Pt = readonly [number, number];

/** Common face sets from FURNI_PALETTE (light -> dark). */
export const FACES = {
  cream: { top: 'a', left: 'b', right: 'c' },
  warm: { top: 'b', left: 'c', right: 'd' },
  oak: { top: 'm', left: 'n', right: 'p' },
  walnut: { top: 'r', left: 's', right: 't' },
  steel: { top: 'h', left: 'i', right: 'j' },
  light: { top: 'g', left: 'h', right: 'i' },
  dark: { top: 'j', left: 'k', right: 'l' },
  ink: { top: 'k', left: 'l', right: 'O' },
  teal: { top: 'A', left: 'B', right: 'C' },
  sky: { top: 'D', left: 'E', right: 'F' },
  lavender: { top: 'G', left: 'H', right: 'I' },
  leaf: { top: 'J', left: 'K', right: 'L' },
  mustard: { top: 'x', left: 'y', right: 'z' },
  glass: { top: 'T', left: 'U', right: 'X' },
} as const satisfies Record<string, Faces>;

export class Canvas {
  readonly px: Key[][];
  constructor(readonly width: number, readonly height: number, readonly ox: number, readonly oy: number) {
    this.px = Array.from({ length: height }, () => new Array<Key>(width).fill('.'));
  }

  /** Screen pixel of tile point (tx, ty) at z px above the floor. */
  at(tx: number, ty: number, z: number): [number, number] {
    return [this.ox + (tx - ty) * 16, this.oy + (tx + ty) * 8 - z];
  }

  /** Fill a convex polygon with whole pixels, column by column (same rule as iso-pixel.ts). */
  poly(pts: readonly Pt[], key: Key): void {
    const xs = pts.map((p) => p[0]);
    for (let cx = Math.round(Math.min(...xs)); cx < Math.round(Math.max(...xs)); cx++) {
      const sx = cx + 0.5;
      let lo = Infinity;
      let hi = -Infinity;
      pts.forEach(([ax, ay], i) => {
        const [bx, by] = pts[(i + 1) % pts.length]!;
        if ((ax <= sx && bx >= sx) || (bx <= sx && ax >= sx)) {
          const ys = ax === bx ? [ay, by] : [ay + ((sx - ax) / (bx - ax)) * (by - ay)];
          lo = Math.min(lo, ...ys);
          hi = Math.max(hi, ...ys);
        }
      });
      for (let y = Math.round(lo); y < Math.round(hi); y++) this.set(cx, y, key);
    }
  }

  set(x: number, y: number, key: Key): void {
    if (y >= 0 && y < this.height && x >= 0 && x < this.width) this.px[y]![x] = key;
  }

  get(x: number, y: number): Key {
    return this.px[y]?.[x] ?? '.';
  }

  /** A box [x0,x1) x [y0,y1) x [z0,z1): its +y face, +x face and top. */
  box(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, f: Faces): void {
    const p = (x: number, y: number, z: number): [number, number] => this.at(x, y, z);
    this.poly([p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)], f.left);
    this.poly([p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], f.right);
    this.poly([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], f.top);
  }

  /** A band on a +y face (at y), x0..x1 along it, z0..z1 up (windows, stripes, drawer fronts). */
  sideBand(y: number, x0: number, x1: number, z0: number, z1: number, key: Key): void {
    this.poly([this.at(x0, y, z0), this.at(x1, y, z0), this.at(x1, y, z1), this.at(x0, y, z1)], key);
  }

  /** A band on a +x face (at x), y0..y1 across it. */
  frontBand(x: number, y0: number, y1: number, z0: number, z1: number, key: Key): void {
    this.poly([this.at(x, y0, z0), this.at(x, y1, z0), this.at(x, y1, z1), this.at(x, y0, z1)], key);
  }

  /** A flat patch on a top face at height z (papers, rugs, a screen glint). */
  topPatch(x0: number, y0: number, x1: number, y1: number, z: number, key: Key): void {
    this.poly([this.at(x0, y0, z), this.at(x1, y0, z), this.at(x1, y1, z), this.at(x0, y1, z)], key);
  }

  /** A straight 1 px line between two screen points (Bresenham). */
  line(a: Pt, b: Pt, key: Key): void {
    let [x0, y0] = [Math.round(a[0]), Math.round(a[1])];
    const [x1, y1] = [Math.round(b[0]), Math.round(b[1])];
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, key);
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /**
   * A wheel seen from the side of a vehicle running along x: a 2:1-correct ellipse on the +y face
   * (the wheel plane is the x-z plane, so it projects to an ellipse leaning with the x axis).
   * Tyre in `tyre`, hub in `hub`, centred at tile (x, y), r px tall.
   */
  wheel(x: number, y: number, r: number, tyre: Key = 'l', hub: Key = 'i'): void {
    for (let a = -r; a <= r; a += 0.25) {
      for (let zz = -r; zz <= r; zz += 0.5) {
        const d = Math.hypot(a, zz) / r;
        if (d > 1) continue;
        const [sx, sy] = this.at(x + a / 16, y, r + zz);
        this.set(Math.round(sx), Math.round(sy), d <= 0.45 ? hub : tyre);
      }
    }
  }

  /** A flat 2:1 ellipse on the ground at height z, centred on tile (cx, cy), radius rx along both axes in tiles. */
  groundDisc(cx: number, cy: number, r: number, z: number, key: Key): void {
    const [mx, my] = this.at(cx, cy, z);
    const w = r * 16 * Math.SQRT2;
    for (let y = -w / 2; y <= w / 2; y++) {
      for (let x = -w; x <= w; x++) {
        if ((x / w) ** 2 + (y / (w / 2)) ** 2 <= 1) this.set(Math.round(mx + x), Math.round(my + y), key);
      }
    }
  }

  /** 1 px outline in `ink` on the silhouette (opaque pixels next to transparent ones). */
  outline(ink: Key = 'O'): void {
    const solid = (x: number, y: number): boolean => this.px[y]?.[x] !== undefined && this.px[y]![x] !== '.' && this.px[y]![x] !== '*';
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (solid(x, y) && (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.px[y]![x] = ink;
  }

  rows(): string[] {
    return this.px.map((r) => r.join(''));
  }
}

export interface Model {
  readonly name: string;
  /** Footprint in tiles along x and y; the anchor is the north corner of this footprint. */
  readonly w: number;
  readonly h: number;
  /** Headroom above the floor plane, px (the tallest point). */
  readonly zMax: number;
  readonly note: string;
  /** One call per frame; a single-frame model has one entry. */
  readonly frames: readonly ((c: Canvas) => void)[];
  readonly fps?: number;
  /** Extra transparent pixels round the footprint (for parts that overhang it, e.g. a lamp arm). */
  readonly pad?: number;
  /** Optional per-frame pass drawn after the outline (1 px twigs, glints that must not be outlined). */
  readonly overlay?: readonly ((c: Canvas) => void)[];
}

export interface RenderedSprite {
  readonly name: string;
  readonly anchor: readonly [number, number];
  readonly frames: readonly (readonly string[])[];
  readonly note: string;
  readonly fps?: number;
}

/** Rasterise a model: anchor at the north corner of its footprint (x = h * 16 + pad). */
export function render(m: Model): RenderedSprite {
  const pad = m.pad ?? 0;
  const width = Math.ceil((m.w + m.h) * 16) + 1 + 2 * pad;
  const height = Math.ceil((m.w + m.h) * 8) + m.zMax + 2 + pad;
  const ox = Math.round(m.h * 16) + pad;
  const oy = m.zMax + 1;
  const frames = m.frames.map((draw, i) => {
    const c = new Canvas(width, height, ox, oy);
    draw(c);
    c.outline();
    m.overlay?.[i]?.(c);
    return c.rows();
  });
  return { name: m.name, anchor: [ox, oy], frames, note: `${m.note} ${width}x${height}, anchor (${ox}, ${oy}) = north corner of the footprint.`, ...(m.fps ? { fps: m.fps } : {}) };
}

const quote = (s: string): string => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** A src/web/sprites/*.ts module holding the rendered sprites as one SpriteSet. */
export function spriteSetFile(constName: string, title: string, doc: string, generator: string, sprites: readonly RenderedSprite[]): string {
  const body = sprites
    .map((s) => {
      const frames = s.frames.map((f) => `        [\n${f.map((r) => `          '${r}',`).join('\n')}\n        ],`).join('\n');
      const fps = s.fps ? `\n      fps: ${s.fps},` : '';
      return `    {\n      name: '${s.name}',\n      anchor: [${s.anchor[0]}, ${s.anchor[1]}],${fps}\n      note: '${quote(s.note)}',\n      frames: [\n${frames}\n      ],\n    },`;
    })
    .join('\n');
  return `import type { SpriteSet } from './format';
import { FURNI_PALETTE } from './furni-palette';

/**
 * ${doc}
 * GENERATED by ${generator}; edit the models there and run it again.
 * Original art, 2:1 isometric, light from the top-left.
 */
export const ${constName}: SpriteSet = {
  title: '${quote(title)}',
  palette: FURNI_PALETTE,
  sprites: [
${body}
  ],
};
`;
}
