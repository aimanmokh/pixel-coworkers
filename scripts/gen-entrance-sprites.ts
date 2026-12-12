import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACES, render, spriteSetFile, type Canvas, type Model } from './iso-model';

/**
 * The entrance (judge A1): a plain sign by the forecourt path (an abstract round mark, no text or
 * brand; the revolving door carries its own canopy), and the warm stone paving of the forecourt.
 * Usage: npx tsx scripts/gen-entrance-sprites.ts
 */

/** A freestanding sign by the forecourt path: a cream panel on a dark plinth with a round mustard mark (no text or brand), 1.6 m. */
function sign(c: Canvas): void {
  c.box(0.2, 0.35, 0.8, 0.65, 0, 3, FACES.dark);
  c.box(0.25, 0.42, 0.75, 0.58, 3, 32, FACES.cream);
  c.sideBand(0.58, 0.32, 0.68, 18, 28, 'y');
  c.sideBand(0.58, 0.38, 0.62, 20, 26, 'x');
  // a 2 px kick plate round the foot of the panel (a 1 px stripe read as a smear at fit)
  c.sideBand(0.58, 0.25, 0.75, 3, 5, 'd');
  c.frontBand(0.75, 0.42, 0.58, 3, 5, 'e');
}

/** Warm stone paving, 2 x 2 slabs a tile, joints a step darker. */
function paving(variant: number): (c: Canvas) => void {
  return (c) => {
    c.topPatch(0, 0, 1, 1, 0, 'c');
    for (const [x, y] of [[0.04, 0.04], [0.54, 0.04], [0.04, 0.54], [0.54, 0.54]] as const) c.topPatch(x, y, x + 0.42, y + 0.42, 0, 'b');
    if (variant === 1) c.topPatch(0.6, 0.6, 0.9, 0.9, 0, 'c');
  };
}

const MODELS: readonly Model[] = [
  { name: 'iso-sign', w: 1, h: 1, zMax: 34, frames: [sign], note: 'Entrance sign 1.6 m by the forecourt path: cream panel on a dark plinth, round mustard mark facing the street (no text or brand).' },
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tiles = [{ name: 'iso-paving', anchor: [16, 0] as const, frames: [0, 1].map((v) => { const m = render({ name: 'iso-paving', w: 1, h: 1, zMax: 0, frames: [paving(v)], note: '' }); return m.frames[0]!.slice(1, 17).map((r) => r.slice(0, 32).replace(/O/g, 'c')); }), note: 'Forecourt paving: warm stone, 2 x 2 slabs a tile. Frame 1 a variant. 32x16, anchor = north corner.' }];
writeFileSync(
  join(root, 'src', 'web', 'sprites', 'furni-entrance.ts'),
  spriteSetFile('FURNI_ENTRANCE', 'Furni: entrance sign and forecourt paving', 'The entrance sign and the forecourt paving.', 'scripts/gen-entrance-sprites.ts', [...MODELS.map(render), ...tiles]),
);
process.stdout.write('wrote furni-entrance.ts\n');
