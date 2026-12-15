import type { BodyView } from './body-view';
import { CX, rgb, rnd } from './pixels';
import type { AnimeLook } from './types';

/** The top, and what is worn on it: tie, lanyard, collar, hood, seams and a pen. */

/** Half widths per row from the shoulders (15) to the hips (21), seen from the front and the side. */
export const CHEST = {
  m: { front: [4, 4, 4, 4, 4, 4, 4], side: [3, 3, 3, 3, 3, 3, 3] },
  f: { front: [3, 4, 4, 3, 3, 4, 4], side: [2, 2.9, 3, 2.4, 2.2, 2.8, 3] },
} as const;

export function torso(b: BodyView): void {
  const { front, side } = CHEST[b.look.sex];
  const [light, mid, dark] = b.colours.top;
  const man = b.look.sex === 'm';
  for (let y = 15; y < 22; y++) {
    const half = Math.sqrt((front[y - 15]! * b.cos) ** 2 + (side[y - 15]! * b.sin) ** 2);
    const narrow = man && y === 15 && Math.abs(b.cos) <= 0.7 ? 1 : 0;
    const left = rnd(CX - half + 0.01);
    const from = left + narrow;
    const to = left + rnd(2 * half) - 1 - narrow;
    for (let x = from; x <= to; x++) {
      const edge = (x === from && y > 17 && Math.abs(b.cos) > 0.7) || (!man && (y === 18 || y === 19) && (x === from || x === to));
      b.upper(x, y, y === 21 || x === to || edge ? dark : y <= 16 && x <= from + 2 ? light : mid);
    }
  }
}

/** A pixel on the cloth: direction round the body, row, and a colour or a step of the top's own ramp. */
type Mark = readonly [f: number, y: number, colour: number | 'l' | 'm' | 'd', dangles?: boolean];
const across = (y: number, colour: Mark[2], at: readonly number[], dangles = false): readonly Mark[] => at.map((f) => [f, y, colour, dangles] as const);

const CREAM = rgb('f4efe4');
const WHITE = rgb('ffffff');
const CARD_SHADE = rgb('cfd6e2');
const COLLAR = rgb('f2f6f6');
const BACK_KNOT = rgb('ffe3c8');
const PEN = rgb('e04848');
const FOUR = [-0.5, -0.16, 0.16, 0.5] as const;

const tie = (accent: number): readonly Mark[] => [
  ...[15, 16, 17, 18, 19, 20].flatMap((y) => across(y, CREAM, [-0.18, 0.18])),
  ...[16, 17, 18, 19].map((y) => [0.14, y, accent, y > 17] as const),
  [-0.14, 17, accent],
  [-0.14, 16, accent],
];
const lanyard = (strap: number): readonly Mark[] => [
  ...across(16, strap, [-0.65, 0.65]),
  ...across(17, strap, [-0.35, 0.35]),
  ...across(18, WHITE, [-0.14, 0.14], true),
  ...across(19, CARD_SHADE, [-0.14, 0.14], true),
];
const COLLAR_FRONT: readonly Mark[] = [...across(16, COLLAR, [-0.14, 0.14]), [-0.14, 17, COLLAR]];
const PEN_FRONT: readonly Mark[] = [[0.6, 17, PEN], [0.6, 18, PEN]];

const JACKET_BACK: readonly Mark[] = [...across(15, CREAM, FOUR), ...across(16, 'd', [-0.7, 0.7]), ...[17, 18, 19, 20, 21].map((y) => [0.14, y, 'd'] as const), [-0.14, 17, 'l']];
const HOOD_BACK: readonly Mark[] = [
  ...across(15, 'l', [-0.8, ...FOUR, 0.8]),
  ...across(16, 'm', FOUR),
  ...across(16, 'd', [-0.85, 0.85]),
  ...across(17, 'd', FOUR),
  ...across(20, 'd', FOUR),
];
const KNOT_BACK: readonly Mark[] = [...across(20, BACK_KNOT, [-0.16, 0.16]), ...across(20, 'd', [-0.55, 0.55]), ...across(21, 'd', [-0.16, 0.16])];
const COLLAR_BACK: readonly Mark[] = [...across(15, COLLAR, FOUR), ...across(17, 'd', [-0.85, ...FOUR, 0.85]), ...across(16, 'l', [-0.5, -0.16, 0.16])];

function frontMarks(b: BodyView): readonly Mark[] {
  const has = (e: AnimeLook['extras'][number]): boolean => b.look.extras.includes(e);
  return [
    ...(has('tie') ? tie(b.colours.accent) : []),
    ...(has('collar') ? COLLAR_FRONT : []),
    ...(has('lanyard') ? lanyard(b.colours.strap) : []),
    ...(b.look.tool === 'pen' ? PEN_FRONT : []),
  ];
}

function backMarks(look: AnimeLook): readonly Mark[] {
  if (look.extras.includes('tie')) return JACKET_BACK;
  if (look.extras.includes('hood')) return HOOD_BACK;
  if (look.extras.includes('collar')) return COLLAR_BACK;
  return look.sex === 'f' && look.skin === 'fair' && !look.longSleeves ? KNOT_BACK : [];
}

/** The reviewer's red pen on the chest of any outfit. */
export function penMark(b: BodyView): void {
  if (b.look.tool !== 'pen' || b.cos <= -0.2) return;
  const half = Math.sqrt((4 * b.cos) ** 2 + (3 * b.sin) ** 2) - 0.4;
  for (const [f, y, colour] of PEN_FRONT) if (Math.cos(f + b.angle) > 0.25) b.upper(rnd(CX + half * Math.sin(f + b.angle)), y, colour as number);
}

/** The neck's shadow on the chest, or the cloth's behind it. */
export function neckShadow(b: BodyView, behind: number): void {
  const colour = b.cos > -0.3 ? b.colours.skin[2] : behind;
  for (let x = rnd(CX - 1.5 + b.sin); x <= rnd(CX + 1.5 + b.sin); x++) b.upper(x, 15, colour);
}

export function clothes(b: BodyView): void {
  const half = Math.sqrt((4 * b.cos) ** 2 + (3 * b.sin) ** 2) - 0.4;
  if (b.cos > -0.2) {
    for (const [f, y, colour, dangles] of frontMarks(b)) {
      const t = f + b.angle;
      const x = rnd(CX + half * Math.sin(t)) + (dangles ? b.dangle : 0);
      if (Math.cos(t) > 0.25 && Math.abs(x - CX) <= half + 0.6) b.upper(x, y, colour as number);
    }
  }
  if (b.cos >= -0.1) return;
  const [l, m, d] = b.colours.top;
  for (const [f, y, colour] of backMarks(b.look)) {
    const t = f + Math.PI + b.angle;
    const own = typeof colour === 'string';
    if (Math.cos(t) > 0.3 && (Math.abs(b.sin) < 0.5 || own)) b.upper(rnd(CX + half * Math.sin(t)), y, own ? { l, m, d }[colour] : colour);
  }
}
