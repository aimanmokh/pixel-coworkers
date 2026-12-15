import type { ToolKind } from '../core/types';
import { drawBaked } from './baked';
import { groundPoint } from './iso-proj';
import { stepMix } from './pixel-light';
import { SHELTER } from './street-layout';
import { TINY_HEIGHT, tinyPixels, tinyWidth } from './tiny-font';
import { DEFAULT_SIGN, type BusSign, type Vehicle } from './traffic';

/**
 * Small lettering and screens on the street, drawn on the faces they sit on (sheared with the iso
 * grid): the bus's LED destination band, the shelter's info screen (helpers at work and done, as
 * pips) and the shelter's poster, which advertises a tool the office used today and changes every
 * 30 seconds. Posters are pictures, never words.
 */

const POSTER_W = 10;
const POSTER_H = 23;
const POSTER_MS = 30_000;

/** 7x7 icons, one per tool kind ('#' ink). */
const ICONS: Readonly<Partial<Record<ToolKind, readonly string[]>>> = {
  read: ['.......', '##.##..', '#.#.#..', '#.#.#..', '#.#.#..', '##.##..', '.......'],
  edit: ['.....##', '....###', '...###.', '..###..', '.###...', '##.....', '#......'],
  bash: ['#......', '.#.....', '..#....', '.#.....', '#......', '...###.', '.......'],
  web: ['..###..', '.#.#.#.', '#######', '#..#..#', '#######', '.#.#.#.', '..###..'],
  plan: ['#.####.', '.......', '#.####.', '.......', '#.###..', '.......', '#.####.'],
  agent: ['.#...#.', '###.###', '.#...#.', '###.###', '###.###', '.......', '.......'],
  skill: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  mcp: ['.#..#..', '.#..#..', '######.', '######.', '.####..', '..##...', '..##...'],
  browser: ['#######', '#.#.#.#', '#######', '#.....#', '#.....#', '#.....#', '#######'],
  publish: ['...#...', '..###..', '.#####.', '...#...', '...#...', '...#...', '.#####.'],
  design: ['.####..', '#.#..#.', '#....##', '#.#..#.', '#...#..', '.###...', '.......'],
  ask: ['.###...', '#...#..', '....#..', '...#...', '..#....', '.......', '..#....'],
};

const POSTER_COLOURS: Readonly<Partial<Record<ToolKind, readonly [bg: string, ink: string]>>> = {
  read: ['#6cc4b2', '#2a2233'], edit: ['#f2a37a', '#2a2233'], bash: ['#2b313b', '#7ef0c9'], web: ['#5ea8f0', '#fbf6ee'],
  plan: ['#fbf6ee', '#2a2233'], agent: ['#a98bea', '#fbf6ee'], skill: ['#ffd86b', '#5a4a63'], mcp: ['#3f9a8a', '#fbf6ee'],
  browser: ['#d9c6ff', '#2a2233'], publish: ['#f28bb0', '#fbf6ee'], design: ['#b9e88a', '#2c5e3e'], ask: ['#ffc4d6', '#5a4a63'],
};

/** The poster up now: today's tools in turn, one every 30 s; the house poster before any tool is used. */
export function posterFor(tools: readonly ToolKind[], now: number): ToolKind | null {
  return tools.length === 0 ? null : tools[Math.floor(now / POSTER_MS) % tools.length]!;
}

/** Poster pixel (col, row) -> screen, on the +x end panel of the shelter (col runs along +y). */
function posterPoint(col: number, row: number): [number, number] {
  const [x, y] = groundPoint(SHELTER.x + 2.94, SHELTER.y + 0.32);
  return [Math.round(x) - col - 1, Math.round(y + col / 2) - 30 + row];
}

/** The poster in the shelter's end panel; `bright` at night (it is backlit). */
export function drawPoster(ctx: CanvasRenderingContext2D, kind: ToolKind | null, bright = false): void {
  const [x0, y0] = posterPoint(POSTER_W - 1, 0);
  const [x1, y1] = posterPoint(0, POSTER_H - 1);
  drawBaked(ctx, `poster|${kind}|${bright}`, { x0, y0, x1, y1 }, (g) => paintPoster(g, kind, bright));
}

function paintPoster(ctx: CanvasRenderingContext2D, kind: ToolKind | null, bright: boolean): void {
  const [bg, ink] = (kind && POSTER_COLOURS[kind]) || ['#fbf6ee', '#c45a86'];
  const icon = (kind && ICONS[kind]) || null;
  const lift = (c: string): string => (bright ? stepMix(c, '#ffffff', 0.15) : c);
  for (let col = 0; col < POSTER_W; col++) {
    for (let row = 0; row < POSTER_H; row++) {
      const iconRow = row - 5;
      const iconCol = col - 1;
      const on = icon ? icon[iconRow]?.[iconCol] === '#' : Math.hypot(col - 4.5, row - 9) < 3.2;
      const band = row >= 16 && row <= 18 && col >= 1 && col <= 8 && (row !== 17 || col < 6);
      ctx.fillStyle = lift(on ? ink : band ? stepMix(bg, ink, 0.35) : row < 3 ? stepMix(bg, ink, 0.15) : bg);
      const [sx, sy] = posterPoint(col, row);
      ctx.fillRect(sx, sy, 1, 1);
    }
  }
}

/** Shelter screen pixel (col along +x, row down) -> screen, on the back panel's front face. */
function screenPoint(col: number, row: number): [number, number] {
  const [x, y] = groundPoint(SHELTER.x + 0.34, SHELTER.y + 0.16);
  return [Math.round(x) + col, Math.round(y + col / 2) - 26 + row];
}

const PIP = { work: '#6cc4b2', done: '#55d68a', off: '#2f3a48', head: '#7fb6d1' } as const;

/** The shelter's info screen: a header line, then helpers at work (top) and done (bottom) as up to 4 pips each. */
export function drawStopScreen(ctx: CanvasRenderingContext2D, atWork: number, done: number): void {
  const rows: readonly (readonly [number, number, string])[] = [[2, atWork, PIP.work], [5, done, PIP.done]];
  ctx.fillStyle = PIP.head;
  for (let c = 1; c < 7; c++) ctx.fillRect(...screenPoint(c, 0), 1, 1);
  for (const [row, n, colour] of rows) {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k < n ? colour : PIP.off;
      const [sx, sy] = screenPoint(1 + k * 2, row);
      ctx.fillRect(sx, sy, 1, 2);
    }
  }
}

/** LED colour for a sign: the lead's team colour, lifted so it reads on the dark band. */
export function ledColour(sign: BusSign): string {
  return stepMix(sign.colour, '#ffffff', 0.25);
}

let projectsHidden = false;

/** Stream-safe: the bus goes by its usual sign instead of the project it brings helpers for. */
export function hideBusProjects(hidden: boolean): void {
  projectsHidden = hidden;
}

export const shownSign = (bus: Pick<Vehicle, 'sign'>): BusSign | null => (bus.sign && projectsHidden ? DEFAULT_SIGN : bus.sign);

const SIGN_BAND = { from: 6.8, to: 10.3, top: 50 } as const;

/** The destination in the bus's LED band (on its +y side over the front windows), centred, sheared with the side. */
export function drawBusSign(ctx: CanvasRenderingContext2D, bus: Vehicle, x0: number, y0: number, wide: number): void {
  const sign = shownSign(bus);
  if (!sign) return;
  const room = Math.floor((SIGN_BAND.to - SIGN_BAND.from) * 16) - 2;
  const text = sign.text.slice(0, Math.floor((room + 1) / 4));
  const start = Math.floor((room - tinyWidth(text)) / 2) + 1;
  const [bx, by] = groundPoint(x0 + SIGN_BAND.from, y0 + wide);
  ctx.fillStyle = ledColour(sign);
  for (const [c, r] of tinyPixels(text)) {
    const col = start + c;
    ctx.fillRect(Math.round(bx) + col, Math.round(by + col / 2) - SIGN_BAND.top + r + (5 - TINY_HEIGHT), 1, 1);
  }
}
