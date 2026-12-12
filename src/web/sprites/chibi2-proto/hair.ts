/**
 * Chibi v2 anime hair, tudung, cap and glasses, drawn natively at 2x by a small shape-and-shade
 * engine: each style is a few shapes (crown, top spikes, pointed bangs, side locks, back, bun),
 * then one shading pass gives the anime-game look:
 *  - cel tones: `H` base, `h` shade on the side away from the light, `=` deep shade on the edge;
 *  - `^` highlight clumps and a broken `:` shine band following the crown;
 *  - a dark strand line down every bang and back clump;
 *  - a bold ink outline round the whole shape.
 * Head layers: crop 40x48, anchor (6, 8) = head-box top-left (the head box is crop cols 6-33,
 * rows 8-33). Generic anime conventions only, no specific character's hairstyle.
 */
import type { Sprite } from '../format';
import { headHalf, headMask } from './head';
import { Grid, HEAD_CROP, Mask, outline, type View } from './kit';

const OX = HEAD_CROP.anchor[0];
const OY = HEAD_CROP.anchor[1];
const CX = 13.5 + OX;
const CY = 10 + OY;

type Spike = readonly [x: number, width: number, length: number, lean?: number];

interface Style {
  /** Volume outside the skull. */
  readonly vol: number;
  /** Local row where the crown ends over the forehead. */
  readonly fringe: number;
  readonly top?: readonly Spike[];
  readonly bangs?: readonly Spike[];
  /** Side locks (se): left and right lock bottoms, local rows. */
  readonly locks?: readonly [left: number, right: number];
  /** Back hair bottom (local row) and how wide it flares. */
  readonly back: number;
  readonly flare?: number;
  readonly bun?: readonly [x: number, y: number, r: number];
  readonly curly?: boolean;
  readonly buzz?: boolean;
}

const BANGS: readonly Spike[] = [[5, 5, 5, -1], [10, 4, 2], [14.5, 5, 6, 1], [19.5, 4, 2], [23.5, 5, 5, 1]];

const STYLES: Readonly<Record<string, Style>> = {
  short: { vol: 2, fringe: 11, top: [[5, 6, 2, -3], [10.5, 6, 3, -1], [16.5, 6, 3, 1], [22, 6, 2, 3]], bangs: BANGS, locks: [19, 18], back: 19 },
  /** Short hair without the top spikes, worn under a cap or headphones band. */
  'short-flat': { vol: 1, fringe: 11, bangs: BANGS, locks: [19, 18], back: 19 },
  curly: { vol: 3, fringe: 11, bangs: BANGS, locks: [19, 18], back: 20, curly: true },
  long: { vol: 2, fringe: 11, bangs: BANGS, locks: [30, 27], back: 38, flare: 2 },
  bun: { vol: 2, fringe: 11, bangs: BANGS, locks: [21, 20], back: 18, bun: [4, -3, 4.5] },
  buzz: { vol: 1, fringe: 8, top: [[8, 4, 1, -1], [13.5, 4, 1], [19, 4, 1, 1]], back: 18, buzz: true },
};

/* ------------------------------------------------------------------ shapes */

/** The crown: the skull's dome plus `vol` px of volume, down to the fringe row. */
function crown(m: Mask, vol: number, until: number): void {
  const rx = 13.6 + vol;
  const ry = 10.4 + vol;
  for (let y = Math.floor(CY - ry); y <= until + OY; y++) {
    const dy = (CY - y) / ry;
    const half = dy > 0 ? rx * Math.sqrt(Math.max(0, 1 - dy * dy)) : rx;
    m.span(y, CX - half, CX + half - 1);
  }
}

const topOf = (m: Mask, x: number): number => {
  for (let y = 0; y < m.h; y++) if (m.has(x, y)) return y;
  return m.h;
};

function topSpikes(m: Mask, spikes: readonly Spike[]): void {
  for (const [x, w, h, lean = 0] of spikes) {
    const cx = x + OX;
    const base = topOf(m, Math.round(cx)) + 2;
    m.spike(cx - w / 2, cx + w / 2, base, cx + lean, base - h - 2);
  }
}

function bangs(m: Mask, fringe: number, list: readonly Spike[]): void {
  for (const [x, w, len, lean = 0] of list) m.spike(x + OX - w / 2, x + OX + w / 2, fringe + OY, x + OX + lean, fringe + OY + len);
}

function locks(m: Mask, fringe: number, [l, r]: readonly [number, number]): void {
  m.spike(OX - 2, OX + 3, fringe + OY, OX, l + OY);
  m.spike(OX + 23, OX + 28, fringe + OY, OX + 26, r + OY);
}

/** Hair round the back of the head down to `to` (local), flaring for long hair, with pointed ends. */
function back(m: Mask, from: number, to: number, vol: number, flare = 0, nape = false): void {
  for (let y = from; y <= to; y++) {
    const ly = Math.min(y, 16);
    const half = Math.max(headHalf(ly) + vol - (nape ? Math.max(0, y - 14) * 1.2 : 0), 3) + (flare * (y - from)) / Math.max(1, to - from);
    m.span(y + OY, CX - half, CX + half - 1);
  }
  const bottom = to + OY;
  for (let x = Math.floor(CX - 12); x <= CX + 12; x += 4) if (m.has(x, bottom)) m.spike(x - 1, x + 2, bottom, x + 0.5, bottom + 3);
}

/** Long hair seen from the front: the back hair only shows round the head, never over the face. */
function behindHead(m: Mask, s: Style): void {
  const b = new Mask(m.w, m.h);
  back(b, s.fringe, s.back, s.vol, s.flare);
  const head = headMask('se');
  const inFrontOfBody = (lx: number, ly: number): boolean => ly > 22 && lx >= 1 && lx <= 26;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (b.has(x, y) && !head.has(x - OX, y - OY) && !inFrontOfBody(x - OX, y - OY)) m.put(x, y);
}

function curls(m: Mask): void {
  for (let a = -2.6; a <= -0.5; a += 0.32) m.ellipse(CX + Math.cos(a) * 15.5, CY + Math.sin(a) * 15.5, 2.6, 2.6);
}

/* ------------------------------------------------------------------ shading */

function shade(m: Mask, s: Style, strands: readonly number[]): Grid {
  const g = new Grid(HEAD_CROP.w, HEAD_CROP.h);
  const r = 13.6 + s.vol;
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!m.has(x, y)) continue;
      const rel = (x - CX) / r;
      const depth = y - topOf(m, x);
      const lower = y > s.fringe + OY + 3;
      let k = rel > 0.42 || (lower && rel > 0.1) ? 'h' : 'H';
      if ((rel > 0.3 || lower) && (!m.has(x + 1, y) || !m.has(x, y + 1))) k = '=';
      if (depth >= 2 && depth <= 4 && rel > -0.85 && rel < 0.25 && x % 8 < 3) k = '^';
      if ((depth === 6 || depth === 7) && rel > -0.72 && rel < 0.5 && x % 7 < 5 && !s.buzz) k = ':';
      if (s.buzz && depth > 1 && x % 3 === 0 && k === 'H') k = 'h';
      g.set(x, y, k);
    }
  for (const x of strands)
    for (let y = s.fringe + OY - 3; y < m.h; y++) if (m.has(x, y) && m.has(x, y + 1) && m.has(x - 1, y) && m.has(x + 1, y)) g.set(x, y, 'h');
  return outline(g);
}

function hairGrid(s: Style, view: View): Grid {
  const m = new Mask(HEAD_CROP.w, HEAD_CROP.h);
  crown(m, s.vol, view === 'se' ? s.fringe : s.fringe + 2);
  if (s.top) topSpikes(m, s.top);
  if (s.curly) curls(m);
  if (s.bun) m.ellipse(OX + (view === 'se' ? s.bun[0] : 13.5), OY + s.bun[1], s.bun[2], s.bun[2]);
  if (view === 'se') {
    if (s.bangs) bangs(m, s.fringe, s.bangs);
    if (s.locks) locks(m, s.fringe, s.locks);
    if (s.back > 20) behindHead(m, s);
    // the back of the head behind the ear (left side), down to the nape
    for (let y = s.fringe; y <= Math.min(s.back, 19); y++) m.span(y + OY, OX - s.vol, OX);
  } else {
    back(m, s.fringe, s.back, s.vol, s.flare, s.back < 22);
  }
  const strands = view === 'se' ? (s.bangs ?? []).map(([x]) => Math.round(x + OX)) : [9, 14, 19, 24, 29].map((x) => x + OX - 6);
  return shade(m, s, strands);
}

/* ------------------------------------------------------------------ tudung */

function tudungGrid(view: View): Grid {
  const m = new Mask(HEAD_CROP.w, HEAD_CROP.h);
  m.ellipse(CX, CY + 3, 16.2, 16.4);
  for (let y = 20; y <= 29; y++) {
    const t = (y - 20) / 9;
    m.span(y + OY, CX - 15.5 - t * 1.5, CX + 15.5 + t * 1.5 - 1);
  }
  m.ellipse(CX, 29 + OY, 17, 2.5);
  const g = new Grid(HEAD_CROP.w, HEAD_CROP.h);
  g.over(shade(m, { vol: 3, fringe: 8, back: 30 }, []));
  if (view === 'se') {
    // the face opening: an oval round the face, from the forehead band to under the chin, inked
    const open = new Mask(HEAD_CROP.w, HEAD_CROP.h).ellipse(CX + 1.5, OY + 15.5, 10.6, 9.2);
    for (let y = OY + 8; y < m.h; y++) for (let x = 0; x < m.w; x++) if (open.has(x, y)) g.set(x, y, '.');
    for (let y = OY + 8; y < m.h; y++)
      for (let x = 0; x < m.w; x++)
        if (open.has(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !open.has(x + dx!, y + dy!) && m.has(x + dx!, y + dy!))) g.set(x, y, 'O');
  }
  // soft folds in the drape
  for (let k = 0; k < 4; k++)
    for (let y = 26 + OY - 6; y <= 38; y++) {
      const x = Math.round(CX - 9 + k * 6 + (y - 28) * 0.4);
      if (g.get(x, y) === 'H') g.set(x, y, 'h');
    }
  return g;
}

/* ------------------------------------------------------------------ cap and glasses */

function capGrid(view: View): Grid {
  const m = new Mask(HEAD_CROP.w, HEAD_CROP.h);
  crown(m, 2.4, 6);
  for (let y = 5; y <= 7; y++) m.span(y + OY, CX + 2, CX + 18 - (y - 5) * (view === 'se' ? 1 : 3));
  const g = new Grid(HEAD_CROP.w, HEAD_CROP.h);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!m.has(x, y)) continue;
      const brim = y >= 5 + OY && x > CX + 2;
      g.set(x, y, brim ? (y === 7 + OY ? 'o' : 'A') : x > CX + 8 || y === 6 + OY ? 'o' : 'A');
    }
  g.set(Math.round(CX - 5), OY - 3, 'W').set(Math.round(CX - 4), OY - 3, 'W').set(Math.round(CX - 5), OY - 2, 'W');
  return outline(g);
}

function glassesGrid(view: View): Grid {
  const g = new Grid(HEAD_CROP.w, HEAD_CROP.h);
  if (view === 'ne') {
    for (let x = 25; x <= 28; x++) g.set(x + OX, 14 + OY, '$');
    return g;
  }
  const frame = (x0: number, x1: number): void => {
    for (let x = x0 + 1; x < x1; x++) g.set(x + OX, 11 + OY, '$').set(x + OX, 19 + OY, '$');
    for (let y = 12; y <= 18; y++) g.set(x0 + OX, y + OY, '$').set(x1 + OX, y + OY, '$');
  };
  frame(5, 13);
  frame(15, 23);
  g.set(14 + OX, 14 + OY, '$');
  for (let x = 1; x <= 4; x++) g.set(x + OX, 14 + OY, '$');
  return g;
}

/* ------------------------------------------------------------------ sprites */

const VIEWS: readonly View[] = ['se', 'ne'];
const head = (name: string, g: Grid, note: string): Sprite => ({ name, anchor: HEAD_CROP.anchor, frames: [g.rows()], note });

export const HAIR2_STYLES = [...Object.keys(STYLES), 'tudung'];

export const CHIBI2_HEAD_LAYERS: readonly Sprite[] = [
  ...Object.entries(STYLES).flatMap(([name, s]) => VIEWS.map((v) => head(`chibi2-hair-${name}-${v}`, hairGrid(s, v), `Chibi v2 anime hair ${name} (${v}): crop 40x48, anchor (6, 8). Tones : ^ H h =.`))),
  ...VIEWS.map((v) => head(`chibi2-hair-tudung-${v}`, tudungGrid(v), `Chibi v2 tudung (${v}): a clean drape over the shoulders with a shine band; colour H h.`)),
  ...VIEWS.map((v) => head(`chibi2-acc-cap-${v}`, capGrid(v), `Chibi v2 cap (${v}) in the accent A; brim toward the facing side.`)),
  ...VIEWS.map((v) => head(`chibi2-acc-glasses-${v}`, glassesGrid(v), `Chibi v2 glasses (${v}), frames in $; drawn before the face.`)),
];
