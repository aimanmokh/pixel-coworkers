import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compose } from '../src/web/people/compose';
import { lookFor } from '../src/web/people/look';
import { PERSON_NAMING } from '../src/web/people/names';
import { ANIMS, bodyName, PEOPLE_SPRITES, type AnimId, type View } from '../src/web/sprites/people/index';
import { Img, png } from './sheet-lib';

/**
 * A sample character pack built from Pixel Coworkers' own people (no third-party art), for tests and for
 * trying the feature: docs/SPRITE-PACKS.md. One sheet, one row per animation and direction, one
 * column per frame; each variant is another block of rows (rowOffset).
 * Usage: npx tsx scripts/make-sample-pack.ts [outDir]   (default: <tmp>/bullpen-sample-pack)
 */

const FRAME_W = 24;
const FRAME_H = 32;
const SAMPLE_ANIMS: readonly AnimId[] = ['idle', 'walk', 'sit', 'sit-type'];
const VIEWS: readonly View[] = ['se', 'ne'];
const ROWS_PER_VARIANT = SAMPLE_ANIMS.length * VIEWS.length;
const MAX_FRAMES = Math.max(...SAMPLE_ANIMS.map((a) => ANIMS[a].frames));

function drawFrame(sheet: Img, sid: string, anim: AnimId, view: View, frame: number, at: readonly [number, number]): void {
  const look = lookFor(sid);
  const body = { name: bodyName('average', anim, view), anim, wanted: anim, view };
  const c = compose({ look, body, frame, naming: PERSON_NAMING, sprites: (n) => PEOPLE_SPRITES.get(n) });
  for (const grid of [c.under, c.over ?? []])
    grid.forEach((row, y) => row.forEach((colour, x) => colour && sheet.put(at[0] + x, at[1] + y, colour)));
}

function sheetFor(sids: readonly string[]): Img {
  const sheet = new Img(FRAME_W * MAX_FRAMES, FRAME_H * ROWS_PER_VARIANT * sids.length);
  sids.forEach((sid, v) =>
    SAMPLE_ANIMS.forEach((anim, a) =>
      VIEWS.forEach((view, d) => {
        const row = v * ROWS_PER_VARIANT + a * VIEWS.length + d;
        for (let f = 0; f < ANIMS[anim].frames; f++) drawFrame(sheet, sid, anim, view, f, [f * FRAME_W, row * FRAME_H]);
      }),
    ),
  );
  return sheet;
}

export function samplePackJson(variants: number): Record<string, unknown> {
  const anims = Object.fromEntries(
    SAMPLE_ANIMS.map((anim, a) => [anim, { rows: { se: a * 2, ne: a * 2 + 1 }, frames: ANIMS[anim].frames, fps: ANIMS[anim].fps }]),
  );
  return {
    name: 'Pixel Coworkers sample',
    license: 'Generated from Pixel Coworkers’ own MIT-licensed people. Test pack only.',
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    anchor: { x: 12, y: 31 },
    scale: 1,
    variants: Array.from({ length: variants }, (_, v) => ({ sheet: 'people.png', rowOffset: v * ROWS_PER_VARIANT })),
    anims,
  };
}

/** Write the sample pack into `dir` (created if needed); returns the folder. */
export function writeSamplePack(dir: string, variants = 2): string {
  mkdirSync(dir, { recursive: true });
  const sids = Array.from({ length: variants }, (_, v) => `sample-${v}`);
  writeFileSync(join(dir, 'people.png'), png(sheetFor(sids)));
  writeFileSync(join(dir, 'pack.json'), `${JSON.stringify(samplePackJson(variants), null, 2)}\n`);
  return dir;
}

const invokedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const out = writeSamplePack(resolve(process.argv[2] ?? join(tmpdir(), 'bullpen-sample-pack')));
  process.stdout.write(`sample pack -> ${out}\n`);
}
