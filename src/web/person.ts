import type { Face } from '../core/mood';
import type { Dir } from '../core/office';
import { frontFace, sideFace } from './face';

/**
 * Procedural pixel person, drawn from rectangles with a 1px outline pass.
 * Origin is the centre of the feet; y grows downward, so body parts are negative.
 */

export type Arms =
  | 'down'
  | 'swing'
  | 'type'
  | 'raise'
  | 'cheer'
  | 'chin'
  | 'facepalm'
  | 'hold'
  | 'reach'
  | 'write'
  | 'phone'
  | 'cup'
  | 'box'
  | 'folder';

export interface Pose {
  readonly dir: Dir;
  readonly step: number;
  readonly seated: boolean;
  readonly arms: Arms;
  readonly frame: number;
  readonly headDown: boolean;
  readonly lift: number;
  readonly blink: boolean;
  /** Expression; defaults to neutral. */
  readonly face?: Face;
  /** Walking right now (the sheet has separate walk cycles). */
  readonly moving?: boolean;
  /** Moving at a run (the boss with Shift held). */
  readonly running?: boolean;
}

export interface Palette {
  readonly skin: string;
  readonly hair: string;
  readonly shirt: string;
  readonly shirtDark: string;
  readonly pants: string;
  readonly shoe: string;
}

type Part = readonly [x: number, y: number, w: number, h: number, color: string, outline?: boolean];

const OUTLINE = '#1b1622';
const PAPER = '#f4efe1';
const INK = '#6f6a7d';
const CARDBOARD = '#c08a52';
const CHAIR = '#3b3550';

const SKINS = ['#f2c9a0', '#e0a97c', '#c68654', '#9b6240', '#6e4630'];
const HAIRS = ['#2b2030', '#5a3726', '#a0522d', '#d9a441', '#3d4a8f', '#b04a6a', '#e8e3d9'];
const SHIRTS: ReadonlyArray<readonly [string, string]> = [
  ['#e4574e', '#b23a36'],
  ['#3f8fd8', '#2c69a6'],
  ['#4fb477', '#37865a'],
  ['#f2a93b', '#c47f22'],
  ['#9b6bd6', '#7449a8'],
  ['#2fb3b3', '#228585'],
  ['#e86fa6', '#b84d7f'],
  ['#8a9b3e', '#677428'],
];
const PANTS = ['#2f3557', '#3b2f2f', '#3c4b3a', '#4a4458'];

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function paletteFor(seed: string): Palette {
  const h = hashString(seed);
  const pick = <T>(arr: readonly T[], shift: number): T => arr[(h >>> shift) % arr.length]!;
  const [shirt, shirtDark] = pick(SHIRTS, 0);
  return { skin: pick(SKINS, 5), hair: pick(HAIRS, 9), shirt, shirtDark, pants: pick(PANTS, 13), shoe: '#231d29' };
}

/** A team member's palette: their own skin, hair and trousers, in their lead's shirt colour. */
export function teamPalette(seed: string, teamShirt: string): Palette {
  return { ...paletteFor(seed), shirt: teamShirt, shirtDark: shade(teamShirt, 0.78) };
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = (v: number): string => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

export const BOSS_PALETTE: Palette = {
  skin: '#e0a97c',
  hair: '#2b2030',
  shirt: '#f4efe1',
  shirtDark: '#cfc6b3',
  pants: '#2f3557',
  shoe: '#231d29',
};

function legs(p: Pose, c: Palette): Part[] {
  if (p.seated) return [];
  const side = p.dir === 'left' || p.dir === 'right';
  const spread = p.step % 2 === 1;
  const lx = side ? (spread ? -3 : -2) : -3;
  const rx = side ? (spread ? 1 : 0) : 1;
  const liftL = !side && p.step === 1 ? 1 : 0;
  const liftR = !side && p.step === 3 ? 1 : 0;
  return [
    [lx, -6, 2, 6 - liftL, c.pants],
    [rx, -6, 2, 6 - liftR, c.pants],
    [lx, -1 - liftL, 2, 1, c.shoe, false],
    [rx, -1 - liftR, 2, 1, c.shoe, false],
  ];
}

function torso(p: Pose, c: Palette): Part[] {
  if (p.dir === 'left' || p.dir === 'right') return [[-3, -13, 6, 7, c.shirt]];
  return [
    [-4, -13, 8, 7, c.shirt],
    [3, -13, 1, 7, c.shirtDark, false],
  ];
}

function head(p: Pose, c: Palette): Part[] {
  const y = p.headDown ? 2 : 0;
  switch (p.dir) {
    case 'up':
      return [[-4, -21 + y, 8, 8, c.hair]];
    case 'down':
      return [
        [-4, -21 + y, 8, 8, c.skin],
        [-4, -22 + y, 8, 3, c.hair, false],
        [-4, -19 + y, 1, 2, c.hair, false],
        [3, -19 + y, 1, 2, c.hair, false],
        ...(p.headDown ? [] : frontFace(p.face ?? 'neutral', p.blink, y).map(([fx, fy, w, h, col]) => [fx, fy, w, h, col, false] as const)),
      ];
    default:
      return [
        [-4, -21 + y, 8, 8, c.skin],
        [-4, -22 + y, 8, 3, c.hair, false],
        [-4, -19 + y, 3, 4, c.hair, false],
        ...sideFace(p.face ?? 'neutral', p.blink, y).map(([fx, fy, w, h, col]) => [fx, fy, w, h, col, false] as const),
      ];
  }
}

function arm(x: number, y: number, h: number, c: Palette, handTop = false): Part[] {
  return [
    [x, y, 2, h, c.shirt],
    [x, handTop ? y : y + h - 1, 2, 1, c.skin, false],
  ];
}

function frontArms(p: Pose, c: Palette): Part[] {
  const f = p.frame % 2;
  switch (p.arms) {
    case 'swing':
      return [...arm(-6, -13 + (p.step === 1 ? 1 : 0), 6, c), ...arm(4, -13 + (p.step === 3 ? 1 : 0), 6, c)];
    case 'type':
      return [...arm(-6, -14 - f, 4, c, true), ...arm(4, -15 + f, 4, c, true)];
    case 'raise':
      return [...arm(-6, -13, 6, c), ...arm(4, -24 - f, 9, c, true)];
    case 'cheer':
      return [...arm(-6, -24, 9, c, true), ...arm(4, -24, 9, c, true)];
    case 'chin':
      return [...arm(-6, -13, 6, c), [2, -13, 2, 3, c.shirt], [0, -15, 2, 2, c.skin]];
    case 'facepalm':
      return [...arm(-6, -13, 6, c), [2, -14, 2, 4, c.shirt], [-2, -18, 4, 2, c.skin]];
    case 'hold':
    case 'folder':
      return [...arm(-6, -13, 4, c), ...arm(4, -13, 4, c), [-4, -11, 8, 5, PAPER], [-3, -9, 6, 1, INK, false]];
    case 'reach':
    case 'write':
      return [...arm(-6, -13, 6, c), ...arm(4 + (p.arms === 'write' ? f : 0), -23 + f, 9, c, true)];
    case 'phone':
      return [...arm(-6, -13, 6, c), [3, -18, 2, 6, c.shirt], [4, -20, 2, 4, OUTLINE]];
    case 'cup':
      return [...arm(-6, -13, 6, c), ...arm(4, -13, 4, c), [4, -11, 3, 3, PAPER], [4, -11, 3, 1, '#7a4b2a', false]];
    case 'box':
      return [...arm(-6, -13, 4, c), ...arm(4, -13, 4, c), [-5, -15, 10, 7, CARDBOARD], [-5, -12, 10, 1, '#9c6b3c', false]];
    default:
      return [...arm(-6, -13, 6, c), ...arm(4, -13, 6, c)];
  }
}

function sideArms(p: Pose, c: Palette): Part[] {
  const f = p.frame % 2;
  switch (p.arms) {
    case 'swing':
      return arm(p.step === 1 ? 1 : p.step === 3 ? -2 : -1, -13, 6, c);
    case 'type':
      return [[0, -12, 4, 2, c.shirt], [4, -13 + f, 1, 2, c.skin, false]];
    case 'folder':
      return [[0, -12, 4, 2, c.shirt], [3, -16, 4, 6, PAPER], [4, -14, 2, 1, INK, false]];
    case 'raise':
    case 'cheer':
    case 'reach':
      return arm(0, -24, 9, c, true);
    case 'phone':
      return [[0, -18, 2, 6, c.shirt], [1, -20, 2, 4, OUTLINE]];
    case 'cup':
      return [[0, -12, 3, 2, c.shirt], [3, -12, 3, 3, PAPER]];
    case 'box':
      return [[-2, -15, 9, 7, CARDBOARD]];
    case 'hold':
      return [[0, -12, 3, 2, c.shirt], [3, -14, 4, 5, PAPER]];
    default:
      return arm(-1, -13, 6, c);
  }
}

function mirror(parts: Part[]): Part[] {
  return parts.map(([x, y, w, h, color, outline]) => [-x - w, y, w, h, color, outline] as const);
}

export function personParts(p: Pose, c: Palette): Part[] {
  const side = p.dir === 'left' || p.dir === 'right';
  const back = p.dir === 'up';
  const arms = side ? sideArms(p, c) : frontArms(p, c);
  const body = [...legs(p, c), ...torso(p, c)];
  const order = back ? [...body, ...head(p, c), ...arms] : [...body, ...arms, ...head(p, c)];
  const ordered = p.arms === 'facepalm' || p.arms === 'chin' || p.arms === 'phone' ? [...body, ...head(p, c), ...arms] : order;
  return p.dir === 'left' ? mirror(ordered) : ordered;
}

function lanyard(p: Pose, color: string): Part[] {
  if (p.dir === 'up') return [];
  const side = p.dir === 'left' || p.dir === 'right';
  return side
    ? [[0, -13, 1, 4, color, false], [0, -10, 2, 2, color, false]]
    : [[-2, -13, 1, 3, color, false], [1, -13, 1, 3, color, false], [-1, -11, 2, 2, color, false]];
}

export function drawPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: Pose,
  c: Palette,
  badge: string | null = null,
): void {
  const ox = Math.round(x);
  const oy = Math.round(y) + (p.seated ? 3 : 0) - p.lift;
  ctx.fillStyle = 'rgba(20,14,30,0.28)';
  ctx.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 2);
  ctx.fillRect(Math.round(x) - 4, Math.round(y), 8, 1);
  const body = personParts(p, c);
  const parts = badge ? [...body, ...(p.dir === 'left' ? mirror(lanyard(p, badge)) : lanyard(p, badge))] : body;
  ctx.fillStyle = OUTLINE;
  for (const [px, py, w, h, , outline] of parts) {
    if (outline !== false) ctx.fillRect(ox + px - 1, oy + py - 1, w + 2, h + 2);
  }
  for (const [px, py, w, h, color] of parts) {
    ctx.fillStyle = color;
    ctx.fillRect(ox + px, oy + py, w, h);
  }
  if (p.seated && p.dir === 'up') drawChairBack(ctx, Math.round(x), Math.round(y));
}

export function drawChairBack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 6, y - 8, 12, 7);
  ctx.fillStyle = CHAIR;
  ctx.fillRect(x - 5, y - 7, 10, 5);
  ctx.fillStyle = '#4c4566';
  ctx.fillRect(x - 5, y - 7, 10, 1);
}
