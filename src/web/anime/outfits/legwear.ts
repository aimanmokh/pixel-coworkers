import type { BodyView, Side } from '../body-view';
import { CX, rgb, rnd } from '../pixels';
import type { Bottom } from './garments';
import type { Worn } from './worn';

/** Legs in trousers, shorts or bare under a skirt, and the shoes, standing, walking and seated. */

const SOLE_SHADE = rgb('cfc8bc');
/** Upper and sole; no upper where the foot shows. */
function shoeColours(w: Worn, far: boolean): readonly [upper: number | null, sole: number] {
  const [light, dark] = w.shoes;
  if (w.shoe.sole !== undefined) return [far ? dark : light, far ? SOLE_SHADE : rgb(w.shoe.sole)];
  if (w.shoe.cut === 'flat') return [null, far ? dark : light];
  return far ? [dark, dark] : [light, dark];
}

/** Two tones of a leg, inner then outer. */
type Pair = readonly [number, number];
const bareLeg = (b: BodyView, far: boolean): Pair => (far ? [b.colours.skin[1], b.colours.skin[2]] : [b.colours.skin[0], b.colours.skin[1]]);
const clothLeg = (w: Worn, far: boolean): Pair => (far ? [w.cloth[2], w.cloth[2]] : [w.cloth[1], w.cloth[2]]);
/** The last row of cloth on the leg: none under a skirt, the knee for shorts. */
const clothEnd = (bottom: Bottom): number => (bottom.kind === 'skirt' ? 0 : bottom.to ?? 99);
const isWide = (bottom: Bottom): boolean => bottom.kind === 'legs' && bottom.wide === true;
const turnsUp = (bottom: Bottom): boolean => bottom.kind === 'legs' && bottom.turnUp === true;

interface LegRow {
  readonly tones: Pair;
  readonly wide: 2 | 3;
}

function legRow(b: BodyView, w: Worn, y: number, end: number, far: boolean): LegRow {
  const bare = y > clothEnd(w.bottom);
  const [upper, sole] = shoeColours(w, far);
  if (w.shoe.cut === 'boot' && y >= end - (clothEnd(w.bottom) < 99 ? 1 : 0)) return { tones: [upper!, sole], wide: 2 };
  if (bare) return { tones: bareLeg(b, far), wide: 2 };
  const cuff = w.cloth[far ? 1 : 0];
  return { tones: turnsUp(w.bottom) && y === end ? [cuff, cuff] : clothLeg(w, far), wide: y < 24 || isWide(w.bottom) ? 3 : 2 };
}

function standingLeg(b: BodyView, w: Worn, side: Side): void {
  const near = -side * b.sin > 0;
  const far = -side * b.sin < -0.2;
  const swing = b.swing * side;
  const together = b.phase === null && Math.abs(b.sin) > 0.6 ? (near ? -0.9 : 1.1) * b.sin : 0;
  const hip = CX + (side * (b.look.sex === 'm' ? 2 : 1.6) * b.cos + together);
  const foot = hip + swing * 2.6 * b.sin;
  const step = rnd(swing * 1.1 * b.cos);
  const lift = b.phase !== null && b.rise * side > 0.5 ? 1 : 0;
  const end = 25 + step - lift;
  for (let y = 21; y <= end; y++) {
    const t = Math.max(0, (y - 22) / Math.max(1, end - 22));
    const x = rnd(hip + (foot - hip) * t - 1);
    const { tones, wide } = legRow(b, w, y, end, far);
    for (let k = 0; k < wide; k++) b.under.px(x + k, y, tones[k === wide - 1 ? 1 : 0]);
  }
  standingShoe(b, w, rnd(foot - 1), 26 + step - lift, far);
}

function standingShoe(b: BodyView, w: Worn, x: number, y: number, far: boolean): void {
  const [upper, sole] = shoeColours(w, far);
  const bare = bareLeg(b, far);
  const toe = Math.abs(b.sin) < 0.4 ? 0 : b.sin > 0 ? 1 : -1;
  if (isWide(w.bottom)) {
    const tones = clothLeg(w, far);
    for (let k = 0; k < 3; k++) b.under.px(x + k, y, tones[k === 2 ? 1 : 0]);
  } else {
    b.under.px(x, y, upper ?? bare[0]);
    b.under.px(x + 1, y, upper ?? bare[1]);
  }
  b.under.row(y + 1, x - (toe < 0 ? 1 : 0), x + 1 + (toe > 0 ? 1 : 0), sole);
}

function shinTones(b: BodyView, w: Worn, y: number, edge: number, far: boolean): Pair {
  const [upper, sole] = shoeColours(w, far);
  if (w.shoe.cut === 'boot' && y === 25) return [upper!, sole];
  const cuff = w.cloth[far ? 1 : 0];
  if (turnsUp(w.bottom) && y === 25) return [cuff, cuff];
  return clothEnd(w.bottom) < 99 ? bareLeg(b, far) : [edge, edge];
}

function seatedLeg(b: BodyView, w: Worn, side: Side): void {
  const hip = CX + side * 2 * b.cos;
  const far = -side * b.sin < -0.2;
  const [main, edge] = clothLeg(w, far);
  const thigh = rnd(hip - 1);
  if (b.cos < -0.2) {
    b.under.row(22, thigh, thigh + 2, main);
    b.under.row(23, thigh, thigh + 2, edge);
    return;
  }
  const knee = rnd(hip + 2.2 * b.sin - 1);
  for (const y of [22, 23]) b.under.row(y, Math.min(thigh, knee), Math.max(thigh, knee) + 2, main);
  for (const y of [24, 25]) {
    const tones = shinTones(b, w, y, edge, far);
    b.under.px(knee, y, tones[0]);
    b.under.px(knee + 1, y, tones[1]);
    if (isWide(w.bottom)) b.under.px(knee + 2, y, edge);
  }
  const [upper, sole] = shoeColours(w, far);
  const bare = bareLeg(b, far);
  b.under.px(knee, 26, upper ?? bare[0]);
  b.under.px(knee + 1, 26, upper ?? bare[1]);
  b.under.row(27, knee - (b.sin < -0.4 ? 1 : 0), knee + 1 + (b.sin > 0.4 ? 1 : 0), sole);
}

export function outfitLegs(b: BodyView, w: Worn): void {
  for (const side of b.order) {
    if (b.seated) seatedLeg(b, w, side);
    else standingLeg(b, w, side);
  }
}
