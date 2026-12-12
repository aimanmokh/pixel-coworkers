import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Builds the true-to-scale vehicles and meeting tables (docs/POLISH.md, "Scale") as text pixel maps:
 * shapes are modelled as boxes in tile units (1 tile = 0.5 m across, 20 px per metre up) and
 * rasterised on the exact 2:1 grid, so every edge steps 2 across and 1 down and every vertical
 * edge is a straight column. Writes src/web/sprites/furni-vehicles.ts and furni-scale.ts.
 * Usage: npx tsx scripts/gen-scale-sprites.ts
 */

type Key = string;
interface Faces {
  readonly top: Key;
  readonly left: Key;
  readonly right: Key;
}
interface Model {
  readonly name: string;
  readonly w: number;
  readonly h: number;
  readonly zMax: number;
  readonly note: string;
  readonly draw: (c: Canvas) => void;
}

class Canvas {
  readonly px: Key[][];
  constructor(readonly width: number, readonly height: number, readonly ox: number, readonly oy: number) {
    this.px = Array.from({ length: height }, () => new Array<Key>(width).fill('.'));
  }

  at(tx: number, ty: number, z: number): [number, number] {
    return [this.ox + (tx - ty) * 16, this.oy + (tx + ty) * 8 - z];
  }

  /** Fill a convex polygon with whole pixels, column by column (same rule as iso-pixel.ts). */
  poly(pts: readonly [number, number][], key: Key): void {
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

  /** A box [x0,x1) x [y0,y1) x [z0,z1) px: its top, +y face and +x face. */
  box(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, f: Faces): void {
    const p = (x: number, y: number, z: number): [number, number] => this.at(x, y, z);
    this.poly([p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)], f.left);
    this.poly([p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], f.right);
    this.poly([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], f.top);
  }

  /** A band on the +y face of a box (windows, stripes), between z0 and z1, x0..x1 along it. */
  sideBand(y: number, x0: number, x1: number, z0: number, z1: number, key: Key): void {
    this.poly([this.at(x0, y, z0), this.at(x1, y, z0), this.at(x1, y, z1), this.at(x0, y, z1)], key);
  }

  /** A band on the +x face of a box, y0..y1 across it. */
  frontBand(x: number, y0: number, y1: number, z0: number, z1: number, key: Key): void {
    this.poly([this.at(x, y0, z0), this.at(x, y1, z0), this.at(x, y1, z1), this.at(x, y0, z1)], key);
  }

  /** A wheel: a dark disc on the +y side at tile x, centred r px above the ground. */
  wheel(x: number, y: number, r: number): void {
    const [cx, cy] = this.at(x, y, r);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx / 0.9, dy);
        if (d <= r) this.set(Math.round(cx + dx), Math.round(cy + dy), d <= r * 0.4 ? 'i' : 'l');
      }
    }
  }

  /** 1 px outline on the silhouette, in O. */
  outline(): void {
    const solid = (x: number, y: number): boolean => this.px[y]?.[x] !== undefined && this.px[y]![x] !== '.';
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (solid(x, y) && (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.px[y]![x] = 'O';
  }

  rows(): string[] {
    return this.px.map((r) => r.join(''));
  }
}

const TAXI: Faces = { top: 'x', left: 'y', right: 'z' };
const CREAM: Faces = { top: 'a', left: 'b', right: 'c' };
const CORAL: Faces = { top: 'u', left: 'v', right: 'w' };
const GLASS: Faces = { top: 'T', left: 'U', right: 'X' };
const DARK: Faces = { top: 'j', left: 'k', right: 'l' };
const WOOD: Faces = { top: 'm', left: 'n', right: 'p' };

/** Car 4.5 x 1.8 x 1.5 m: 9 x 3.6 tiles, 30 px tall. */
function taxi(c: Canvas): void {
  c.box(0, 0, 9, 3.6, 4, 17, TAXI);
  c.box(2.3, 0.3, 6.6, 3.3, 17, 27, GLASS);
  c.box(2.3, 0.3, 6.6, 3.3, 27, 29, TAXI);
  c.sideBand(3.3, 4.3, 4.6, 17, 27, 'y');
  c.frontBand(6.6, 0.3, 3.3, 26, 27, 'z');
  c.box(4, 1.3, 5, 2.3, 29, 33, { top: 'a', left: 'b', right: 'c' });
  c.wheel(1.9, 3.6, 7);
  c.wheel(7.1, 3.6, 7);
  c.frontBand(9, 0.4, 1.0, 10, 13, 'S');
  c.frontBand(9, 2.6, 3.2, 10, 13, 'S');
  c.sideBand(3.6, 0.2, 8.8, 9, 10, 'z');
}

/** Courier van 5 x 2 x 2.2 m: 10 x 4 tiles, 44 px tall. */
function van(c: Canvas): void {
  c.box(0, 0, 7.4, 4, 4, 44, CREAM);
  c.box(7.4, 0, 10, 4, 4, 22, CREAM);
  c.box(7.4, 0.2, 9.0, 3.8, 22, 36, GLASS);
  c.box(7.4, 0.2, 9.0, 3.8, 36, 38, CREAM);
  c.sideBand(4, 0.3, 7.1, 18, 22, 'v');
  c.sideBand(4, 3.0, 3.8, 30, 34, 'u');
  c.frontBand(10, 0.4, 1.1, 12, 15, 'S');
  c.frontBand(10, 2.9, 3.6, 12, 15, 'S');
  c.wheel(2.0, 4, 7);
  c.wheel(8.1, 4, 7);
}

/** City bus 12 x 2.5 x 3.2 m: 24 x 5 tiles, 64 px tall. */
function bus(c: Canvas): void {
  c.box(0, 0, 24, 5, 6, 62, CORAL);
  c.box(8, 1, 14, 4, 62, 68, DARK);
  for (let x = 1; x < 22; x += 3) c.sideBand(5, x, x + 2.6, 32, 52, 'U');
  c.frontBand(24, 0.4, 4.6, 30, 54, 'U');
  c.frontBand(24, 1.2, 3.8, 55, 60, 'S');
  c.sideBand(5, 21.6, 23.4, 8, 50, 'Q');
  c.sideBand(5, 0, 24, 26, 28, 'w');
  c.frontBand(24, 0.5, 1.2, 14, 18, 'S');
  c.frontBand(24, 3.8, 4.5, 14, 18, 'S');
  c.wheel(3.5, 5, 9);
  c.wheel(19, 5, 9);
}

const SKY: Faces = { top: 'D', left: 'E', right: 'F' };

/** Bus shelter 3 x 1.5 x 2.5 m: 6 x 3 tiles, 50 px; open toward +y (the road). */
function shelter(c: Canvas): void {
  c.box(0.1, 0.1, 6, 0.3, 2, 46, GLASS);
  c.box(0.1, 0.3, 0.3, 2.4, 2, 46, GLASS);
  c.box(1, 0.6, 5, 1.3, 8, 10, WOOD);
  c.box(1.2, 0.8, 1.4, 1.1, 0, 8, DARK);
  c.box(4.6, 0.8, 4.8, 1.1, 0, 8, DARK);
  c.box(5.5, 0.4, 5.8, 2.2, 4, 40, { top: 'g', left: 'S', right: 'h' });
  c.box(0.2, 2.5, 0.5, 2.8, 0, 46, DARK);
  c.box(5.5, 2.5, 5.8, 2.8, 0, 46, DARK);
  c.box(0, 0, 6, 3, 46, 50, SKY);
}

/** Meeting table, 0.75 m (15 px): a honey top on a dark pedestal per 1 x 1 m of top. */
function table(w: number, h: number): (c: Canvas) => void {
  return (c) => {
    const legs = w === 2 && h === 2 ? [[1, 1]] : [[0.75, 0.5], [2.25, 0.5]];
    for (const [lx, ly] of legs) {
      c.box(lx! - 0.35, ly! - 0.25, lx! + 0.35, ly! + 0.25, 0, 2, DARK);
      c.box(lx! - 0.12, ly! - 0.1, lx! + 0.12, ly! + 0.1, 2, 12, DARK);
    }
    c.box(0.1, 0.1, w - 0.1, h - 0.1, 12, 15, WOOD);
    const papers = w === 2 ? [[0.4, 0.4], [1.1, 1.2]] : [[0.4, 0.25], [1.9, 0.3]];
    for (const [px, py] of papers) c.box(px!, py!, px! + 0.45, py! + 0.35, 15, 16, { top: 'a', left: 'b', right: 'c' });
    const mugs = w === 2 ? [[1.3, 0.5], [0.6, 1.3]] : [[1.2, 0.4], [2.6, 0.45]];
    for (const [mx, my] of mugs) c.box(mx!, my!, mx! + 0.16, my! + 0.16, 15, 19, { top: 'u', left: 'v', right: 'w' });
    const [lx, ly] = w === 2 ? [0.9, 0.35] : [0.75, 0.2];
    c.box(lx, ly, lx + 0.55, ly + 0.4, 15, 16, { top: 'i', left: 'j', right: 'k' });
    c.box(lx, ly, lx + 0.55, ly + 0.06, 16, 23, { top: 'j', left: 'D', right: 'k' });
  };
}

const MODELS: readonly Model[] = [
  { name: 'iso-taxi', w: 9, h: 3.6, zMax: 34, draw: taxi, note: 'Mustard taxi, 4.5 x 1.8 x 1.5 m: footprint 9 x 3.6 tiles along x, 30 px tall plus an invented roof light (no brand). Drives along +x, seen from its +y side.' },
  { name: 'iso-van', w: 10, h: 4, zMax: 45, draw: van, note: 'Cream courier van, 5 x 2 x 2.2 m: footprint 10 x 4 tiles along x, 44 px tall, coral stripe and a plain dot mark (no logo). Drives along +x.' },
  { name: 'iso-bus', w: 24, h: 5, zMax: 69, draw: bus, note: 'Coral city bus, 12 x 2.5 x 3.2 m: footprint 24 x 5 tiles along x, 64 px tall, window band, lit destination display (no text), roof unit. Drives along +x.' },
  { name: 'iso-bus-stop', w: 6, h: 3, zMax: 51, draw: shelter, note: 'Bus shelter 3 x 1.5 x 2.5 m: footprint 6 x 3 tiles, 50 px; sky-blue roof, glass back and end panels, wooden bench, lit advert panel at the +x end; open side faces +y (the road).' },
  { name: 'iso-meeting-table', w: 2, h: 2, zMax: 16, draw: table(2, 2), note: 'Meeting table 1 x 1 m, 0.75 m high (15 px): honey top on one charcoal pedestal, a laptop, papers and two coral mugs. Footprint 2x2.' },
  { name: 'iso-meeting-table-long', w: 3, h: 1, zMax: 16, draw: table(3, 1), note: 'Long meeting table 1.5 x 0.5 m, 0.75 m high (15 px): honey top on two charcoal pedestals, a laptop, papers and two coral mugs. Footprint 3x1.' },
];

function render(m: Model): { name: string; anchor: [number, number]; rows: string[]; note: string } {
  const width = Math.ceil((m.w + m.h) * 16) + 1;
  const height = Math.ceil((m.w + m.h) * 8) + m.zMax + 2;
  const ox = Math.round(m.h * 16);
  const oy = m.zMax + 1;
  const c = new Canvas(width, height, ox, oy);
  m.draw(c);
  c.outline();
  return { name: m.name, anchor: [ox, oy], rows: c.rows(), note: `${m.note} ${width}x${height}, anchor (${ox}, ${oy}) = north corner of the footprint. Generated by scripts/gen-scale-sprites.ts.` };
}

function setFile(constName: string, title: string, what: string, models: readonly Model[]): string {
  const body = models
    .map(render)
    .map((s) => `    {\n      name: '${s.name}',\n      anchor: [${s.anchor[0]}, ${s.anchor[1]}],\n      note: '${s.note}',\n      frames: [\n        [\n${s.rows.map((r) => `          '${r}',`).join('\n')}\n        ],\n      ],\n    },`)
    .join('\n');
  return `import type { SpriteSet } from './format';
import { FURNI_PALETTE } from './furni-palette';

/**
 * True-to-scale ${what} (docs/POLISH.md, "Scale").
 * GENERATED by scripts/gen-scale-sprites.ts; edit the models there and run it again.
 * Original art, 2:1 isometric, light from the top-left.
 */
export const ${constName}: SpriteSet = {
  title: '${title}',
  palette: FURNI_PALETTE,
  sprites: [
${body}
  ],
};
`;
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vehicles = MODELS.filter((m) => ['iso-taxi', 'iso-van', 'iso-bus'].includes(m.name));
const rest = MODELS.filter((m) => !vehicles.includes(m));
writeFileSync(join(root, 'src', 'web', 'sprites', 'furni-vehicles.ts'), setFile('FURNI_VEHICLES', 'Furni to scale: taxi, van, bus', 'vehicles', vehicles));
writeFileSync(join(root, 'src', 'web', 'sprites', 'furni-scale.ts'), setFile('FURNI_SCALE', 'Furni to scale: bus shelter, meeting tables', 'bus shelter and meeting tables', rest));
process.stdout.write(`wrote ${MODELS.length} sprites\n`);
