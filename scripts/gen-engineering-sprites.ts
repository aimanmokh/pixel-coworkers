import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, FACES, render, spriteSetFile, type Faces, type Key, type Model, type RenderedSprite } from './iso-model';

/**
 * Engineering's own pieces (docs/review: ENG-06, ENG-08, F01, F06, F09-F11), modelled with the
 * shared modeller at 20 px per metre, lit from the top-left, 1 px O outline:
 *  - iso-server-rack-y: a 19" rack 1x2 deep with its front on the narrow +y face, so a row of racks
 *    along x shows every front to the camera; plus iso-server-rack-y-glow, its LEDs alone for night.
 *  - iso-server-door-y: the steel door in a wall along y, closed or swung open into the room.
 *  - iso-desk-stack, iso-desk-folder, iso-paper-balls: desk and bin clutter that tells a story.
 * Writes src/web/sprites/furni-engineering*.ts (split to stay under 800 lines a file).
 * Usage: npx tsx scripts/gen-engineering-sprites.ts
 */

const PX = 1 / 16;
const DARK = FACES.dark;
const STEEL = FACES.steel;
const CREAM = FACES.cream;
const MANILA: Faces = { top: 'x', left: 'y', right: 'z' };

/* ---- server rack ------------------------------------------------------------------------- */

/** Rack modes: idle blink, serving (activity strip lit: a dev server runs on it), alarm (API error). */
export type RackMode = 'idle' | 'serving' | 'alarm';
const RACK_FRONT = 1.95;
const RACK_X0 = 0.12;
const RACK_X1 = 0.88;
const UNITS = [5, 10, 15, 20, 25, 30];

function rackBody(c: Canvas): void {
  c.box(RACK_X0, 0.05, RACK_X1, RACK_FRONT, 0, 40, DARK);
  c.sideBand(RACK_FRONT, RACK_X0, RACK_X1, 0, 2, 'l');
  c.sideBand(RACK_FRONT, RACK_X0 + 0.06, RACK_X1 - 0.06, 3, 38, 'l');
  for (const z of UNITS) {
    c.sideBand(RACK_FRONT, RACK_X0 + 0.1, RACK_X1 - 0.1, z, z + 4, 'k');
    c.sideBand(RACK_FRONT, RACK_X0 + 0.36, RACK_X1 - 0.18, z + 2, z + 3, 'j');
  }
  for (let y = 0.25; y < 1.8; y += 0.25) c.frontBand(RACK_X1, y, y + PX, 6, 34, 'k');
  for (let y = 0.2; y < 1.8; y += 0.3) c.topPatch(RACK_X0 + 0.15, y, RACK_X1 - 0.15, y + 0.1, 40, 'k');
}

/** A small deterministic hash: which LEDs are lit in which blink phase. */
const lit = (unit: number, phase: number, salt: number): boolean => ((unit * 7 + phase * 13 + salt * 5) % 11) % 3 !== 0;

/** The LEDs and the activity strip, drawn after the outline so they stay single pixels. */
function rackLights(mode: RackMode, phase: number, glowOnly: boolean): (c: Canvas) => void {
  return (c) => {
    const dot = (x: number, z: number, k: Key): void => c.sideBand(RACK_FRONT, x, x + PX, z, z + 1, k);
    UNITS.forEach((z, u) => {
      if (mode === 'alarm') {
        if (phase % 2 === 0) dot(RACK_X0 + 0.14, z + 2, 'V');
        else if (!glowOnly) dot(RACK_X0 + 0.14, z + 2, '5');
        return;
      }
      const on = lit(u, phase, 1);
      if (on || !glowOnly) dot(RACK_X0 + 0.14, z + 2, on ? 'K' : 'L');
      const amber = lit(u, phase, 4) && u % 3 === 1;
      if (amber || !glowOnly) dot(RACK_X0 + 0.22, z + 2, amber ? 'y' : 'L');
    });
    const strip: Key | null = mode === 'serving' ? (phase % 2 === 0 ? 'R' : 'A') : glowOnly ? null : 'C';
    if (strip) c.sideBand(RACK_FRONT, RACK_X1 - 0.14, RACK_X1 - 0.14 + PX, 6, 34, strip);
  };
}

/** Frames 0-3 idle blink phases, 4-7 serving, 8-9 alarm (on, off). */
const RACK_FRAMES: readonly [RackMode, number][] = [
  ['idle', 0], ['idle', 1], ['idle', 2], ['idle', 3],
  ['serving', 0], ['serving', 1], ['serving', 2], ['serving', 3],
  ['alarm', 0], ['alarm', 1],
];

/* ---- server room door -------------------------------------------------------------------- */

const DOOR_H = 25;

function doorClosed(c: Canvas): void {
  c.box(0.42, 0.06, 0.58, 0.94, 0, DOOR_H, STEEL);
  c.frontBand(0.58, 0.06, 0.94, 0, 3, 'k');
  c.frontBand(0.58, 0.22, 0.72, 12, 13, 'h');
  c.frontBand(0.58, 0.62, 0.72, 15, 22, 'X');
  c.frontBand(0.58, 0.14, 0.2, 14, 17, 'l');
}

function doorOpen(c: Canvas): void {
  c.box(0.5, 0.84, 1.36, 0.94, 0, DOOR_H, STEEL);
  c.sideBand(0.94, 0.5, 1.36, 0, 3, 'k');
  c.sideBand(0.94, 0.62, 1.12, 12, 13, 'h');
  c.sideBand(0.94, 0.66, 0.76, 15, 22, 'X');
}

/** The card reader's LED: green when the door is shut and armed, off while open. */
const doorLed = (on: boolean) => (c: Canvas): void => {
  if (on) c.frontBand(0.58, 0.16, 0.16 + PX, 16, 17, 'K');
};

/* ---- clutter ----------------------------------------------------------------------------- */

/** A stack of printouts that grows with the context window: 2, 4, 6 px, then 7 px with a red tab. */
function deskStack(level: number): (c: Canvas) => void {
  return (c) => {
    const h = [2, 4, 6, 7][level]!;
    c.box(0.28, 0.3, 0.72, 0.7, 0, h, CREAM);
    for (let z = 1; z < h; z += 2) c.sideBand(0.7, 0.28, 0.72, z, z + 1, 'c');
    if (level === 3) c.box(0.62, 0.7, 0.7, 0.78, h - 3, h - 1, { top: 'V', left: 'V', right: '5' });
  };
}

function deskFolder(c: Canvas): void {
  c.box(0.24, 0.32, 0.78, 0.68, 0, 1, MANILA);
  c.topPatch(0.3, 0.36, 0.7, 0.6, 1, 'a');
  c.box(0.24, 0.32, 0.78, 0.68, 1, 2, MANILA);
  c.box(0.3, 0.28, 0.46, 0.32, 1, 2, MANILA);
}

/** Crumpled paper on the shred bin's lid: one ball, two, then a small pile. */
function paperBalls(n: 1 | 2 | 4): (c: Canvas) => void {
  const spots: readonly [number, number, number][] = [[0.6, 0.4, 16], [0.66, 0.56, 16], [0.16, 0.46, 16], [0.62, 0.46, 19]];
  return (c) => {
    for (const [x, y, z] of spots.slice(0, n)) c.box(x, y, x + 0.18, y + 0.18, z, z + 3, CREAM);
  };
}

/* ---- the lead's terminal ----------------------------------------------------------------- */

/** What the terminal's flat screen shows: off, a prompt, scrolling output. */
type TermScreen = 'off' | 'prompt' | 'scroll';
const PANEL_X = 0.42;
const PANEL_Y0 = 0.45;
const PANEL_Y1 = 1.55;
const PANEL_Z0 = 28;
const PANEL_Z1 = 42;

/** Standing desk 1x2 along y, 1.1 m (22 px), white laminate on slim steel legs, a keyboard on top. */
function standingDesk(c: Canvas): void {
  for (const [x, y] of [[0.12, 0.12], [0.8, 0.12], [0.12, 1.76], [0.8, 1.76]] as const) c.box(x, y, x + 0.08, y + 0.08, 0, 20, STEEL);
  c.box(0.1, 0.25, 0.9, 1.75, 9, 10, STEEL);
  c.box(0.05, 0.05, 0.95, 1.95, 20, 22, CREAM);
  c.box(0.6, 0.6, 0.85, 1.4, 22, 23, DARK);
}

/** A slim flat monitor on a stand, its screen on the +x face (toward whoever stands at it). */
function flatPanel(screen: TermScreen): (c: Canvas) => void {
  return (c) => {
    standingDesk(c);
    c.box(0.3, 0.85, 0.5, 1.15, 22, 23, DARK);
    c.box(0.36, 0.95, 0.42, 1.05, 23, PANEL_Z0, DARK);
    c.box(PANEL_X - 0.06, PANEL_Y0, PANEL_X, PANEL_Y1, PANEL_Z0, PANEL_Z1, DARK);
    c.frontBand(PANEL_X, PANEL_Y0 + 0.06, PANEL_Y1 - 0.06, PANEL_Z0 + 1, PANEL_Z1 - 1, 'Q');
    if (screen === 'off') return;
    const lines = screen === 'prompt' ? [[PANEL_Z1 - 4, 0.3]] : [[PANEL_Z1 - 4, 0.7], [PANEL_Z1 - 7, 0.5], [PANEL_Z1 - 10, 0.8], [PANEL_Z1 - 13, 0.4]];
    for (const [z, len] of lines) c.frontBand(PANEL_X, PANEL_Y0 + 0.12, PANEL_Y0 + 0.12 + len!, z!, z! + 1, 'R');
  };
}

/* ---- render ------------------------------------------------------------------------------ */

/** Re-anchor a 1x1 clutter model at the centre of its base (like the other desk clutter). */
const baseCentre = (s: RenderedSprite): RenderedSprite => ({ ...s, anchor: [s.anchor[0], s.anchor[1] + 8], note: s.note.replace(/anchor \(\d+, \d+\) = north corner of the footprint\./, `anchor (${s.anchor[0]}, ${s.anchor[1] + 8}) = centre of its base on the desk top.`) });

const blank = (): void => undefined;

const MODELS: readonly Model[] = [
  {
    name: 'iso-server-rack-y',
    w: 1,
    h: 2,
    zMax: 41,
    frames: RACK_FRAMES.map(() => rackBody),
    overlay: RACK_FRAMES.map(([mode, phase]) => rackLights(mode, phase, false)),
    note: 'Server rack 2.0 m (40 px), 1 wide and 2 deep, charcoal, front on the narrow +y face (toward the cold aisle and the camera): six server units, a green/amber LED pair each and a teal activity strip; vented +x side. Frames 0-3 idle blink phases, 4-7 serving (activity strip lit, a dev server runs on it), 8-9 alarm (red LEDs on/off). Footprint 1x2.',
  },
  {
    name: 'iso-server-rack-y-glow',
    w: 1,
    h: 2,
    zMax: 41,
    frames: RACK_FRAMES.map(() => blank),
    overlay: RACK_FRAMES.map(([mode, phase]) => rackLights(mode, phase, true)),
    note: 'Only the lit LEDs and activity strip of iso-server-rack-y, frame for frame, to redraw over the night ambient. Footprint 1x2.',
  },
  {
    name: 'iso-server-door-y',
    w: 2,
    h: 1,
    zMax: 26,
    frames: [doorClosed, doorOpen],
    overlay: [doorLed(true), doorLed(false)],
    note: 'Steel server-room door in a wall along y (the wall runs through the middle of the tile), cut at the wall height like the walls: kick plate, push bar, narrow vision panel, card-reader LED. Frame 0 shut (green LED), 1 swung open into the room (+x). Anchor = north corner of the doorway tile.',
  },
  {
    name: 'iso-terminal-flat',
    w: 1,
    h: 2,
    zMax: PANEL_Z1 + 2,
    frames: (['off', 'prompt', 'scroll'] as const).map(flatPanel),
    note: 'The lead\'s standing terminal: a 1.1 m standing desk 1x2 along y in white laminate on slim steel legs, a slim flat monitor on a stand with its screen on the +x face (the user stands on the +x side), a keyboard. Matches the flat screens on the desks (round 2: no CRT among flat screens). Frames: 0 off, 1 prompt, 2 scrolling green text (key R, recoloured for a pass or a fail). Footprint 1x2.',
  },
  { name: 'iso-desk-stack', w: 1, h: 1, zMax: 8, frames: [0, 1, 2, 3].map(deskStack), note: 'Desk clutter: printouts stacked beside the screen, growing with the context window. Frames 0-2 short to tall, 3 tall with a red tab (nearly full).' },
  { name: 'iso-desk-folder', w: 1, h: 1, zMax: 3, frames: [deskFolder], note: 'Desk clutter: a manila folder from the filing cabinet, a sheet peeking out.' },
  { name: 'iso-paper-balls', w: 1, h: 1, zMax: 22, frames: [paperBalls(1), paperBalls(2), paperBalls(4)], note: 'Crumpled paper on the bins\' lids after failed runs: frames 0 one ball, 1 two, 2 a small pile. Footprint 1x1, drawn at the bins\' anchor.' },
];

const CLUTTER = new Set(['iso-desk-stack', 'iso-desk-folder']);

const MAX_LINES = 780;
const linesOf = (s: RenderedSprite): number => s.frames.reduce((n, f) => n + f.length + 2, 8);

/** Sprites in files of at most MAX_LINES lines (one sprite per file when it is that big alone). */
function chunks(all: readonly RenderedSprite[]): RenderedSprite[][] {
  const out: RenderedSprite[][] = [[]];
  let n = 20;
  for (const s of all) {
    if (n + linesOf(s) > MAX_LINES && out[out.length - 1]!.length) {
      out.push([]);
      n = 20;
    }
    out[out.length - 1]!.push(s);
    n += linesOf(s);
  }
  return out;
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sprites = MODELS.map((m) => {
  const r = render(m);
  return CLUTTER.has(m.name) ? baseCentre(r) : r;
});
chunks(sprites).forEach((part, i) => {
  const suffix = i === 0 ? '' : `-${i + 1}`;
  const constName = i === 0 ? 'FURNI_ENGINEERING' : `FURNI_ENGINEERING_${i + 1}`;
  writeFileSync(
    join(root, 'src', 'web', 'sprites', `furni-engineering${suffix}.ts`),
    spriteSetFile(constName, `Furni: engineering (part ${i + 1})`, 'Engineering and server-room pieces: a rack that faces its aisle, the server door, desk and bin clutter.', 'scripts/gen-engineering-sprites.ts', part),
  );
  process.stdout.write(`furni-engineering${suffix}.ts (${constName}): ${part.map((s) => s.name).join(', ')}\n`);
});
