import { isoPoint, type Item } from './iso-proj';
import type { WallKind } from '../core/office';
import { pixelColumn, pixelEdge, pixelPoly, type Pt } from './iso-pixel';

/**
 * Cut-away interior walls: thin planes with a clean outlined cap, so they read as walls and not as
 * counters. Runs join across room-paint changes and meet at T-junctions; a doorway gets a door
 * frame (the wall end thickened, in the wall's colours) on each side and a threshold on the floor. Each run is drawn once into its own
 * small canvas (crisp whole pixels) and reused every frame.
 */

/** Height of the cut-away walls (1.3 m): above desks and chair backs; walls fade where someone stands behind them. */
export const LOW_WALL_H = 26;
/** Wall thickness in tiles (about 3 px of cap on screen). */
export const THICK = 0.18;

/** Solid wall caps (colour judge): a warm white top over a darker under-edge; the ink only on the back silhouette. */
const CAP = '#fffaf2';
const CAP_EDGE = '#8c7a66';

/** How a cap is painted: its top, its back edge, the camera-facing under-edge and the lip of shade under that. */
export interface CapPaint {
  readonly top: string;
  readonly back: string;
  readonly under: string;
  readonly lip: string;
}

/**
 * Round 2 (pixel and colour judges): a dark back edge stepping along a white top read as a dashed
 * black-and-white zipper. The cap is now one solid light band, its back edge only a shade off the
 * top, over a darker under-edge with a softer lip of shade below it.
 */
const WALL_CAP: CapPaint = { top: CAP, back: '#eee3d3', under: CAP_EDGE, lip: '#c4b29c' };

export function wallCapPaint(): CapPaint {
  return WALL_CAP;
}
/** Window bays in outer walls: the sill height and the glass above it. */
const SILL_H = 9;

export interface PaneLook {
  readonly face: string;
  readonly side: string;
  /** The window's glint ('' for none: a dark pane at night reflects nothing). */
  readonly glint: string;
}

const DAY_PANE: PaneLook = { face: 'rgba(190,226,244,0.55)', side: 'rgba(150,196,220,0.6)', glint: 'rgba(255,255,255,0.7)' };
/** At night the panes show the room light: warm where someone is in, a dim warm grey where not. */
const LIT_PANE: PaneLook = { face: 'rgba(255,214,150,0.82)', side: 'rgba(236,186,122,0.82)', glint: 'rgba(255,244,214,0.8)' };
const DIM_PANE: PaneLook = { face: 'rgba(120,112,128,0.7)', side: 'rgba(96,90,108,0.72)', glint: '' };
/** An empty room with its ceiling lights on (the office stays lit at night): a softer warm glow than a room in use. */
const ON_PANE: PaneLook = { face: 'rgba(238,204,156,0.74)', side: 'rgba(214,178,130,0.76)', glint: '' };

/** How a window pane looks: the sky by day; at night warm where the room is in use, softer where only its lights are on, dim where dark. */
export function paneLook(night: boolean, lit: boolean, on = false): PaneLook {
  if (!night) return DAY_PANE;
  if (lit) return LIT_PANE;
  return on ? ON_PANE : DIM_PANE;
}

/** What a run shows beyond its shape: night, which of its tiles' rooms are in use, a lit glass partition. */
export interface RunLook {
  readonly night: boolean;
  /** Per tile along the run: the room behind is in use (lights its window at night). */
  readonly lit?: readonly boolean[];
  /** Per tile along the run: the room behind has its lights on (its window glows softly at night even when empty). */
  readonly on?: readonly boolean[];
  /** Frosted glass glowing warm while the room behind it is in use. */
  readonly glassLit?: boolean;
}

const DAY: RunLook = { night: false };

export interface WindowFrame {
  /** A mullion at the tile's start edge. */
  readonly start: boolean;
  /** A closing post at its end edge (the window's last pane). */
  readonly end: boolean;
  /** The window's one glint, on its first pane. */
  readonly glint: boolean;
}

/** Posts and glints for a run's window tiles: a post at both ends of a window and between its panes. */
export function windowFrames(glazed: readonly boolean[]): WindowFrame[] {
  return glazed.map((g, i) => ({ start: g, end: g && !glazed[i + 1], glint: g && !glazed[i - 1] }));
}
const bits = (b: readonly boolean[] | undefined): string => (b ?? []).map((v) => (v ? 1 : 0)).join('');
const lookKey = (l: RunLook): string => `${l.night ? 'n' : 'd'}${l.glassLit ? 'g' : ''}${bits(l.lit)}|${bits(l.on)}`;
const MULLION = '#8c7a66';
const GLASS_FRAME = '#6f7b89';
const GLASS_CAP = '#cfd6de';
interface JambPaint {
  readonly cap: string;
  readonly lit: string;
  readonly dark: string;
  /** The cap's back edges (a shade off the cap) and its camera-facing edges and doorway post. */
  readonly back: string;
  readonly edge: string;
}
const STEEL_JAMB: JambPaint = { cap: '#cfd6de', lit: '#a3aebb', dark: '#6f7b89', back: '#b9c2cc', edge: GLASS_FRAME };

export interface WallCell {
  readonly x: number;
  readonly y: number;
  readonly axis: 'x' | 'y';
  readonly kind: WallKind;
  readonly paint: string;
  /** A window bay: a low sill with glass above it, up to the cut. */
  readonly glazed?: boolean;
}

export interface Run {
  readonly axis: 'x' | 'y';
  readonly kind: WallKind;
  /** Footprint in tiles: [x0, y0, x1, y1). */
  readonly box: readonly [number, number, number, number];
  /** Paint per tile along the run, from the start. */
  readonly paints: readonly string[];
  /** Window bays per tile along the run (outer walls only). */
  readonly glazed?: readonly boolean[];
  /** First wall tile along the run (x for x runs, y for y runs), before any corner extension. */
  readonly from: number;
  /** Whether each end stops free (drawn with an outlined end) or runs into another wall. */
  readonly open: readonly [boolean, boolean];
  /** Whether each end stands beside a doorway (gets a jamb post). */
  readonly jamb: readonly [boolean, boolean];
}

const key = (x: number, y: number): string => `${x},${y}`;

/** Where a run starts along its axis, walking back over joinable neighbours. */
function runStart(t: WallCell, byKey: ReadonlyMap<string, WallCell>, used: ReadonlySet<string>): WallCell {
  const [dx, dy] = t.axis === 'x' ? [1, 0] : [0, 1];
  let start = t;
  for (;;) {
    const prev = byKey.get(key(start.x - dx, start.y - dy));
    if (!prev || prev.axis !== t.axis || prev.kind !== t.kind || used.has(key(prev.x, prev.y))) return start;
    start = prev;
  }
}

/**
 * Join wall cells of the same kind and direction into straight runs. `offset` places the wall
 * across its tile (0.5 - THICK/2 for the middle). `others` are all wall tiles (to meet them at
 * corners) and `doors` the doorway tiles (to put jambs beside them).
 */
export function runsOf(cells: readonly WallCell[], offset: number, others: ReadonlySet<string> = new Set(), doors: ReadonlySet<string> = new Set()): Run[] {
  const byKey = new Map(cells.map((c) => [key(c.x, c.y), c] as const));
  const used = new Set<string>();
  const runs: Run[] = [];
  for (const t of cells) {
    if (used.has(key(t.x, t.y))) continue;
    const start = runStart(t, byKey, used);
    const [dx, dy] = t.axis === 'x' ? [1, 0] : [0, 1];
    const paints: string[] = [];
    const glazed: boolean[] = [];
    for (let cur: WallCell | undefined = start; cur && cur.axis === t.axis && cur.kind === t.kind && !used.has(key(cur.x, cur.y)); cur = byKey.get(key(cur.x + dx, cur.y + dy))) {
      used.add(key(cur.x, cur.y));
      paints.push(cur.paint);
      glazed.push(cur.glazed === true);
    }
    const run = makeRun(t, start, paints, offset, others, doors);
    runs.push(glazed.some(Boolean) ? { ...run, glazed } : run);
  }
  return runs;
}

function makeRun(t: WallCell, start: WallCell, paints: string[], offset: number, others: ReadonlySet<string>, doors: ReadonlySet<string>): Run {
  const len = paints.length;
  const [dx, dy] = t.axis === 'x' ? [1, 0] : [0, 1];
  const before = key(start.x - dx, start.y - dy);
  const after = key(start.x + dx * len, start.y + dy * len);
  const meets = (k: string): boolean => others.has(k) && !doors.has(k);
  const ext0 = meets(before) ? 0.5 + THICK / 2 : 0;
  const ext1 = meets(after) ? 0.5 + THICK / 2 : 0;
  const box: Run['box'] =
    t.axis === 'x'
      ? [start.x - ext0, start.y + offset, start.x + len + ext1, start.y + offset + THICK]
      : [start.x + offset, start.y - ext0, start.x + offset + THICK, start.y + len + ext1];
  return {
    axis: t.axis,
    kind: t.kind,
    box,
    paints,
    from: t.axis === 'x' ? start.x : start.y,
    open: [ext0 === 0, ext1 === 0],
    jamb: [doors.has(before), doors.has(after)],
  };
}

/** The shaded side of a paint colour. */
export function shade(hex: string, k = 0.89): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): string => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

const cache = new Map<string, { canvas: HTMLCanvasElement; x: number; y: number }>();
let cacheVersion = '';

/** A sortable item for a run; `version` changes when the building does (drops cached drawings). */
export function runItem(run: Run, version: string, people: readonly (readonly [number, number])[] = [], look: RunLook = DAY): Item {
  const [, , x1, y1] = run.box;
  return { depth: x1 + y1 - 1, box: run.box, draw: (ctx) => drawRunCached(ctx, run, version, seeThrough(run, people), look) };
}

/** How far behind a wall someone may stand and still be seen through it, in tiles. */
const BEHIND = 2.4;
const FADED = 0.35;

/** Columns over which a see-through span eases back to solid, so it never shows a hard-edged window (UI-18). */
const FEATHER = 4;

/** The wall's opacity at screen column x: FADED inside a span, easing to solid over its last FEATHER columns. */
export function fadeAlpha(x: number, spans: readonly (readonly [number, number])[]): number {
  let alpha = 1;
  for (const [a, b] of spans) {
    if (x < a || x >= b) continue;
    const edge = Math.min(x - a, b - 1 - x);
    const t = Math.min(1, (edge + 1) / (FEATHER + 1));
    alpha = Math.min(alpha, Math.round((1 - (1 - FADED) * t) * 100) / 100);
  }
  return alpha;
}

/**
 * Screen-x spans where the wall turns see-through because someone stands just behind it, so a
 * cut-away wall never hides a person (a seated worker, someone in the corridor).
 */
export function seeThrough(run: Run, people: readonly (readonly [number, number])[]): [number, number][] {
  const [x0, y0, x1, y1] = run.box;
  const spans: [number, number][] = [];
  for (const [px, py] of people) {
    const hidden = run.axis === 'x' ? py < y0 && py > y0 - BEHIND && px > x0 - 0.6 && px < x1 + 0.6 : px < x0 && px > x0 - BEHIND && py > y0 - 0.6 && py < y1 + 0.6;
    if (!hidden) continue;
    const [sx] = isoPoint(px, py);
    spans.push([Math.round(sx) - 11, Math.round(sx) + 11]);
  }
  return spans;
}

function drawRunCached(ctx: CanvasRenderingContext2D, run: Run, version: string, faded: readonly [number, number][], look: RunLook): void {
  if (cacheVersion !== version) {
    cache.clear();
    cacheVersion = version;
  }
  const k = `${run.kind}:${run.axis}:${run.box.join(',')}:${run.paints.join('')}:${lookKey(look)}`;
  let hit = cache.get(k);
  if (!hit) {
    hit = renderRun(run, look);
    cache.set(k, hit);
  }
  if (faded.length === 0) return void ctx.drawImage(hit.canvas, hit.x, hit.y);
  drawSliced(ctx, hit, faded);
}

/** Draw a cached run in vertical slices, see-through where someone stands behind it. */
function drawSliced(ctx: CanvasRenderingContext2D, hit: { canvas: HTMLCanvasElement; x: number; y: number }, faded: readonly [number, number][]): void {
  const w = hit.canvas.width;
  const alphaAt = (col: number): number => fadeAlpha(hit.x + col, faded);
  let start = 0;
  for (let col = 1; col <= w; col++) {
    if (col < w && alphaAt(col) === alphaAt(start)) continue;
    ctx.globalAlpha = alphaAt(start);
    ctx.drawImage(hit.canvas, start, 0, col - start, hit.canvas.height, hit.x + start, hit.y, col - start, hit.canvas.height);
    start = col;
  }
  ctx.globalAlpha = 1;
}

function renderRun(run: Run, look: RunLook): { canvas: HTMLCanvasElement; x: number; y: number } {
  const [x0, y0, x1, y1] = run.box;
  const pts = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)];
  const left = Math.floor(Math.min(...pts.map((p) => p[0]))) - 3;
  const right = Math.ceil(Math.max(...pts.map((p) => p[0]))) + 3;
  const top = Math.floor(Math.min(...pts.map((p) => p[1]))) - LOW_WALL_H - 3;
  const bottom = Math.ceil(Math.max(...pts.map((p) => p[1]))) + 2;
  const canvas = document.createElement('canvas');
  canvas.width = right - left;
  canvas.height = bottom - top;
  const g = canvas.getContext('2d')!;
  g.translate(-left, -top);
  if (run.kind !== 'wall') drawGlass(g, run, look.glassLit === true);
  else drawWall(g, run, look);
  drawJambs(g, run);
  return { canvas, x: left, y: top };
}

const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

/** Corners of a run's footprint between two points along it (tile units). */
function slice(run: Run, s0: number, s1: number): { a: Pt; b: Pt; c: Pt; d: Pt } {
  const [x0, y0, x1, y1] = run.box;
  const [ax, ay, bx, by] = run.axis === 'x' ? [s0, y0, s1, y1] : [x0, s0, x1, s1];
  return { a: isoPoint(ax, ay), b: isoPoint(bx, ay), c: isoPoint(bx, by), d: isoPoint(ax, by) };
}

/** The tile-unit stretch of a run, cut per tile so each piece takes its room's paint. */
function pieces(run: Run): { s0: number; s1: number; paint: string; glazed: boolean; tile: number }[] {
  const [x0, y0, x1, y1] = run.box;
  const [lo, hi] = run.axis === 'x' ? [x0, x1] : [y0, y1];
  const out: { s0: number; s1: number; paint: string; glazed: boolean; tile: number }[] = [];
  for (let s = lo; s < hi - 1e-6; ) {
    const e = Math.min(hi, Math.floor(s + 1e-6) + 1);
    const i = Math.min(run.paints.length - 1, Math.max(0, Math.floor((s + e) / 2 - run.from)));
    out.push({ s0: s, s1: e, paint: run.paints[i]!, glazed: run.glazed?.[i] === true && e - s > 0.5, tile: i });
    s = e;
  }
  return out;
}

function drawWall(g: CanvasRenderingContext2D, run: Run, look: RunLook = DAY): void {
  const h = LOW_WALL_H;
  const parts = pieces(run);
  const frames = windowFrames(parts.map((p) => p.glazed));
  parts.forEach((p, i) => {
    const { b, c, d } = slice(run, p.s0, p.s1);
    const lit = p.paint;
    const dark = shade(p.paint, 0.86);
    const top = p.glazed ? SILL_H : h;
    pixelPoly(g, [d, c, up(c, top), up(d, top)], lit);
    pixelPoly(g, [b, c, up(c, top), up(b, top)], dark);
    pixelPoly(g, [d, c, up(c, 2), up(d, 2)], shade(lit, 0.8));
    pixelPoly(g, [b, c, up(c, 2), up(b, 2)], shade(dark, 0.8));
    if (p.glazed) drawPane(g, run, p.s0, p.s1, frames[i]!, paneLook(look.night, look.lit?.[p.tile] === true, look.on?.[p.tile] === true));
  });
  capAndEnds(g, run, h, WALL_CAP);
}

/**
 * A tint over some of a run's window panes, drawn just after the run: the "needs you" beacon, a
 * pane-shaped pulse that never covers the wall or anything in front of the window.
 */
export function paneTintItem(run: Run, tiles: readonly boolean[], colour: string, alpha: number): Item {
  const [, , x1, y1] = run.box;
  return {
    depth: x1 + y1 - 1 + 0.001,
    box: run.box,
    draw: (ctx) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const p of pieces(run)) {
        if (!p.glazed || !tiles[p.tile]) continue;
        const { b, c, d } = slice(run, p.s0, p.s1);
        const [f0, f1] = run.axis === 'x' ? [d, c] : [b, c];
        pixelPoly(ctx, [up(f0, SILL_H + 1), up(f1, SILL_H + 1), up(f1, LOW_WALL_H - 1), up(f0, LOW_WALL_H - 1)], colour);
      }
      ctx.restore();
    },
  };
}

const NOTE_COLOURS = ['#ffd86b', '#f28bb0', '#a9d8ff', '#b9e88a'] as const;

/**
 * Sticky notes on a glass partition's room side, two rows of up to `count`: each meeting brief
 * pinned up where the room can see it. Drawn just after the run.
 */
export function stickyNotesItem(run: Run, count: number): Item {
  const [x0, y0, x1, y1] = run.box;
  const [lo, hi] = run.axis === 'x' ? [x0, x1] : [y0, y1];
  // The partition's back end, clear of a screen standing in front of the rest: three notes a row
  const perRow = Math.max(1, Math.min(3, Math.floor((hi - lo - 0.3) / 0.45)));
  return {
    depth: x1 + y1 - 1 + 0.002,
    box: run.box,
    draw: (ctx) => {
      for (let i = 0; i < Math.min(count, perRow * 2); i++) {
        const s = lo + 0.3 + (i % perRow) * 0.45;
        const h = i < perRow ? 19 : 13;
        const [px, py] = run.axis === 'x' ? isoPoint(s, y1) : isoPoint(x1, s);
        ctx.fillStyle = NOTE_COLOURS[i % NOTE_COLOURS.length]!;
        for (let u = 0; u < 4; u++) {
          const dx = run.axis === 'x' ? u : -u;
          ctx.fillRect(Math.round(px) + dx, Math.round(py) - h + Math.floor(u / 2), 1, 4);
        }
      }
    },
  };
}

/** A window above the sill: glass from the sill to the cut, a sill line, posts at the window's ends and between panes, one glint. */
function drawPane(g: CanvasRenderingContext2D, run: Run, s0: number, s1: number, frame: WindowFrame, look: PaneLook): void {
  const h = LOW_WALL_H;
  const { b, c, d } = slice(run, s0, s1);
  const face: [Pt, Pt] = run.axis === 'x' ? [d, c] : [b, c];
  pixelPoly(g, [up(d, SILL_H), up(c, SILL_H), up(c, h), up(d, h)], look.face);
  pixelPoly(g, [up(b, SILL_H), up(c, SILL_H), up(c, h), up(b, h)], look.side);
  pixelEdge(g, up(face[0], SILL_H), up(face[1], SILL_H), MULLION);
  if (frame.start) pixelColumn(g, face[0][0] - (run.axis === 'x' ? 0 : 1), face[0][1] - h, face[0][1] - SILL_H, MULLION);
  if (frame.end) pixelColumn(g, face[1][0] - (run.axis === 'x' ? 1 : 0), face[1][1] - h, face[1][1] - SILL_H, MULLION);
  if (!frame.glint || !look.glint) return;
  const mid: Pt = [(face[0][0] + face[1][0]) / 2, (face[0][1] + face[1][1]) / 2];
  pixelEdge(g, up(mid, h - 6), up([mid[0] + (run.axis === 'x' ? 4 : -4), mid[1] + 2], h - 6), look.glint);
}

/** The solid top cap, its under-edge and lip, and edges where the run stops free. */
function capAndEnds(g: CanvasRenderingContext2D, run: Run, h: number, paint: CapPaint): void {
  const [x0, y0, x1, y1] = run.box;
  const { a, b, c, d } = slice(run, run.axis === 'x' ? x0 : y0, run.axis === 'x' ? x1 : y1);
  const [ua, ub, uc, ud] = [up(a, h), up(b, h), up(c, h), up(d, h)];
  pixelPoly(g, [ua, ub, uc, ud], paint.top);
  const [back, front] = run.axis === 'x' ? [[ua, ub], [ud, uc]] : [[ua, ud], [ub, uc]];
  pixelEdge(g, back[0]!, back[1]!, paint.back);
  if (paint.lip !== paint.under) pixelEdge(g, down(front[0]!, 1), down(front[1]!, 1), paint.lip);
  pixelEdge(g, front[0]!, front[1]!, paint.under);
  const start = run.axis === 'x' ? d : b;
  if (run.open[0]) pixelColumn(g, start[0] - (run.axis === 'x' ? 0 : 1), start[1] - h, start[1], paint.under);
  if (run.open[1]) pixelColumn(g, c[0] - (run.axis === 'x' ? 1 : 0), c[1] - h, c[1], paint.under);
}

const down = (p: Pt, n: number): Pt => [p[0], p[1] + n];

export interface GlassLook {
  /** Fill of the camera-facing faces up to `bandFrom` (or all the way when it is 0). */
  readonly face: string;
  readonly side: string;
  /** Fill above `bandFrom`: the clear strip over frosted glass. */
  readonly band: string;
  readonly bandFrom: number;
  /** A 1 px etched line across frosted glass (empty for clear glass). */
  readonly etch: string;
}

const CLEAR_FACE = 'rgba(200,232,246,0.38)';
const CLEAR_SIDE = 'rgba(150,196,220,0.42)';
/** Frosted glass is see-through only above head height (1.1 m): a clear band over a milky pane. */
const FROST_BAND_FROM = 22;

/** How a glass partition is painted: clear, or frosted (warm while the room behind is in use). */
export function glassLook(kind: WallKind, lit: boolean): GlassLook {
  if (kind !== 'frosted') return { face: CLEAR_FACE, side: CLEAR_SIDE, band: CLEAR_FACE, bandFrom: 0, etch: '' };
  return lit
    ? { face: 'rgba(250,236,212,0.88)', side: 'rgba(228,208,180,0.88)', band: CLEAR_FACE, bandFrom: FROST_BAND_FROM, etch: '#f3d9ae' }
    : { face: 'rgba(236,242,247,0.86)', side: 'rgba(210,222,232,0.86)', band: CLEAR_FACE, bandFrom: FROST_BAND_FROM, etch: '#dbe4ec' };
}

function drawGlass(g: CanvasRenderingContext2D, run: Run, lit = false): void {
  const h = LOW_WALL_H;
  const [x0, y0, x1, y1] = run.box;
  const { b, c, d } = slice(run, run.axis === 'x' ? x0 : y0, run.axis === 'x' ? x1 : y1);
  const look = glassLook(run.kind, lit);
  const top = look.bandFrom || h;
  pixelPoly(g, [d, c, up(c, top), up(d, top)], look.face);
  pixelPoly(g, [b, c, up(c, top), up(b, top)], look.side);
  if (look.bandFrom) {
    pixelPoly(g, [up(d, top), up(c, top), up(c, h), up(d, h)], look.band);
    pixelPoly(g, [up(b, top), up(c, top), up(c, h), up(b, h)], CLEAR_SIDE);
  }
  const face: [Pt, Pt] = run.axis === 'x' ? [d, c] : [b, c];
  if (look.etch) {
    pixelEdge(g, up(face[0], 13), up(face[1], 13), look.etch);
    pixelEdge(g, up(face[0], top), up(face[1], top), GLASS_FRAME);
  }
  pixelPoly(g, [face[0], face[1], up(face[1], 2), up(face[0], 2)], GLASS_FRAME);
  const [lo, hi] = run.axis === 'x' ? [x0, x1] : [y0, y1];
  for (let t = Math.ceil(lo); t <= hi + 1e-6; t += 1) {
    const p = run.axis === 'x' ? isoPoint(t, y1) : isoPoint(x1, t);
    pixelColumn(g, p[0] - 1, p[1] - h, p[1], GLASS_FRAME);
  }
  capAndEnds(g, run, h, { top: GLASS_CAP, back: GLASS_FRAME, under: GLASS_FRAME, lip: GLASS_FRAME });
}

/**
 * Door frames at the ends that open onto a doorway: the wall end thickens a little into a frame in
 * the wall's own colours, cap height, outlined on the doorway side, so the opening reads without a
 * post sticking up.
 */
function drawJambs(g: CanvasRenderingContext2D, run: Run): void {
  const [x0, y0, x1, y1] = run.box;
  const [lo, hi] = run.axis === 'x' ? [x0, x1] : [y0, y1];
  const w = 0.14;
  const ends: { s: number; paint: string; doorSide: 'low' | 'high' }[] = [];
  if (run.jamb[0]) ends.push({ s: lo, paint: run.paints[0]!, doorSide: 'low' });
  if (run.jamb[1]) ends.push({ s: hi - w, paint: run.paints[run.paints.length - 1]!, doorSide: 'high' });
  for (const e of ends) {
    const box: [number, number, number, number] =
      run.axis === 'x' ? [e.s, y0 - 0.04, e.s + w, y1 + 0.04] : [x0 - 0.04, e.s, x1 + 0.04, e.s + w];
    const paint: JambPaint = run.kind !== 'wall' ? STEEL_JAMB : { cap: CAP, lit: shade(e.paint, 0.95), dark: shade(e.paint, 0.8), back: WALL_CAP.back, edge: WALL_CAP.under };
    frame(g, box, run.axis, e.doorSide, paint);
  }
}

function frame(g: CanvasRenderingContext2D, [x0, y0, x1, y1]: readonly number[], axis: 'x' | 'y', doorSide: 'low' | 'high', paint: JambPaint): void {
  const h = LOW_WALL_H;
  const a = isoPoint(x0!, y0!);
  const b = isoPoint(x1!, y0!);
  const c = isoPoint(x1!, y1!);
  const d = isoPoint(x0!, y1!);
  pixelPoly(g, [d, c, up(c, h), up(d, h)], paint.lit);
  pixelPoly(g, [b, c, up(c, h), up(b, h)], paint.dark);
  pixelPoly(g, [up(a, h), up(b, h), up(c, h), up(d, h)], paint.cap);
  pixelEdge(g, up(a, h), up(b, h), paint.back);
  pixelEdge(g, up(a, h), up(d, h), paint.back);
  pixelEdge(g, up(d, h), up(c, h), paint.edge);
  pixelEdge(g, up(b, h), up(c, h), paint.edge);
  const edge = doorSide === 'high' ? c : axis === 'x' ? d : b;
  pixelColumn(g, edge[0] - (edge === b || edge === c ? 1 : 0), edge[1] - h, edge[1], paint.edge);
}

/** Floor polygons (tile units) for a run's contact shadow: a strip on the +x / +y side, light from the top-left. */
export function runShadow(run: Run): readonly (readonly [number, number])[] {
  const [x0, y0, x1, y1] = run.box;
  return run.axis === 'y'
    ? [[x1, y0 + 0.08], [x1 + 0.32, y0 + 0.22], [x1 + 0.32, y1], [x1, y1]]
    : [[x0 + 0.1, y1], [x1, y1], [x1 + 0.12, y1 + 0.14], [x0 + 0.22, y1 + 0.14]];
}

/** A threshold line across a doorway tile, along the wall's line. */
export function thresholdOf(x: number, y: number, axis: 'x' | 'y'): readonly (readonly [number, number])[] {
  const m0 = 0.5 - THICK / 2;
  const m1 = 0.5 + THICK / 2;
  return axis === 'x' ? [[x, y + m0], [x + 1, y + m0], [x + 1, y + m1], [x, y + m1]] : [[x + m0, y], [x + m1, y], [x + m1, y + 1], [x + m0, y + 1]];
}
