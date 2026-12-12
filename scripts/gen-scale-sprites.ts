import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, FACES, render, spriteSetFile, type Model } from './iso-model';

/**
 * Builds the true-to-scale meeting and café tables (docs/POLISH.md, "Scale") as text pixel maps with the
 * shared modeller (scripts/iso-model.ts). The street (vehicles, shelter, lamp, trees) lives in
 * scripts/gen-street-sprites.ts. Writes src/web/sprites/furni-scale.ts.
 * Usage: npx tsx scripts/gen-scale-sprites.ts
 */

const DARK = FACES.dark;
const WOOD = FACES.oak;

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
    for (const [px, py] of papers) c.box(px!, py!, px! + 0.45, py! + 0.35, 15, 16, FACES.cream);
    const mugs = w === 2 ? [[1.3, 0.5], [0.6, 1.3]] : [[1.2, 0.4], [2.6, 0.45]];
    for (const [mx, my] of mugs) c.box(mx!, my!, mx! + 0.16, my! + 0.16, 15, 19, { top: 'u', left: 'v', right: 'w' });
    const [lx, ly] = w === 2 ? [0.9, 0.35] : [0.75, 0.2];
    c.box(lx, ly, lx + 0.55, ly + 0.4, 15, 16, { top: 'i', left: 'j', right: 'k' });
    c.box(lx, ly, lx + 0.55, ly + 0.06, 16, 23, { top: 'j', left: 'D', right: 'k' });
  };
}

/** What lies on a café table: 0 lunch served, 1 laid with a jug and glasses, 2 a napkin holder, a bud vase and a glass. */
type CafeSet = 0 | 1 | 2;
const MARBLE = FACES.light;
const GLASS = FACES.glass;

function cafeTop(c: Canvas, w: number, set: CafeSet): void {
  const mid = w / 2;
  if (set === 0) {
    for (const x of [mid - 0.75, mid + 0.2]) {
      c.box(x, 0.25, x + 0.55, 0.75, 15, 16, FACES.oak);
      c.box(x + 0.12, 0.35, x + 0.42, 0.62, 16, 17, FACES.cream);
      c.box(x + 0.18, 0.42, x + 0.34, 0.55, 17, 18, { top: 'K', left: 'L', right: 'L' });
    }
  }
  if (set !== 2) {
    c.box(mid - 0.1, 0.4, mid + 0.1, 0.58, 15, 22, GLASS);
    for (const x of [mid - 0.45, mid + 0.35]) c.box(x, 0.2, x + 0.1, 0.3, 15, 18, GLASS);
    return;
  }
  c.box(mid - 0.3, 0.35, mid - 0.05, 0.5, 15, 19, FACES.steel);
  c.box(mid + 0.15, 0.4, mid + 0.27, 0.52, 15, 21, GLASS);
  c.box(mid + 0.18, 0.43, mid + 0.24, 0.49, 21, 24, { top: 'M', left: 'N', right: 'P' });
  c.box(mid + 0.5, 0.25, mid + 0.6, 0.35, 15, 18, GLASS);
}

/** Café table 0.75 m (15 px): a pale marble top on slim charcoal pedestals with round feet, one per metre. */
function cafeTable(w: number, set: CafeSet): (c: Canvas) => void {
  return (c) => {
    for (let i = 0; i < w; i += 1) {
      const lx = i + 0.5;
      c.box(lx - 0.28, 0.3, lx + 0.28, 0.7, 0, 1, DARK);
      c.box(lx - 0.06, 0.45, lx + 0.06, 0.55, 1, 13, DARK);
    }
    c.box(0.08, 0.1, w - 0.08, 0.9, 13, 15, MARBLE);
    cafeTop(c, w, set);
  };
}

const cafeNote = (w: number): string =>
  `Café table ${w / 2} x 0.5 m (${w}x1 tiles), 0.75 m high (15 px): pale marble top on slim charcoal pedestals, for kitchen chairs round it. Frames by state: 0 lunch served (two trays, a jug, glasses), 1 laid (jug and glasses), 2 laid (napkin holder, bud vase, a glass). Footprint ${w}x1.`;

const MODELS: readonly Model[] = [
  { name: 'iso-cafe-table-2', w: 2, h: 1, zMax: 25, frames: [0, 1, 2].map((k) => cafeTable(2, k as CafeSet)), note: cafeNote(2) },
  { name: 'iso-cafe-table-3', w: 3, h: 1, zMax: 25, frames: [0, 1, 2].map((k) => cafeTable(3, k as CafeSet)), note: cafeNote(3) },
  { name: 'iso-meeting-table', w: 2, h: 2, zMax: 16, frames: [table(2, 2)], note: 'Meeting table 1 x 1 m, 0.75 m high (15 px): honey top on one charcoal pedestal, a laptop, papers and two coral mugs. Footprint 2x2.' },
  { name: 'iso-meeting-table-long', w: 3, h: 1, zMax: 16, frames: [table(3, 1)], note: 'Long meeting table 1.5 x 0.5 m, 0.75 m high (15 px): honey top on two charcoal pedestals, a laptop, papers and two coral mugs. Footprint 3x1.' },
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = spriteSetFile('FURNI_SCALE', 'Furni to scale: meeting and café tables', 'True-to-scale meeting and café tables (docs/POLISH.md, "Scale").', 'scripts/gen-scale-sprites.ts', MODELS.map(render));
writeFileSync(join(root, 'src', 'web', 'sprites', 'furni-scale.ts'), file);
process.stdout.write(`wrote ${MODELS.length} sprites\n`);
