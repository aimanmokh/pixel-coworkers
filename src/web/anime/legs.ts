import type { BodyView, Side } from './body-view';
import { CX, rnd } from './pixels';

/** Legs, shoes and skirts: standing, through a two-step walk, or seated. */

interface LegPlace {
  readonly hip: number;
  readonly foot: number;
  /** Rows the foot moves toward the viewer. */
  readonly step: number;
  readonly lift: 0 | 1;
  readonly far: boolean;
}

function place(b: BodyView, side: Side): LegPlace {
  const near = -side * b.sin > 0;
  const spread = side * (b.look.sex === 'm' ? 2 : 1.6) * b.cos;
  const together = b.phase === null && Math.abs(b.sin) > 0.6 ? (near ? -0.9 : 1.1) * b.sin : 0;
  const hip = spread + together;
  const swing = b.swing * side;
  return {
    hip: CX + hip,
    foot: CX + hip + swing * 2.6 * b.sin,
    step: rnd(swing * 1.1 * b.cos),
    lift: b.phase !== null && Math.max(0, b.rise * side) > 0.5 ? 1 : 0,
    far: -side * b.sin < -0.2,
  };
}

function legColours(b: BodyView, far: boolean): readonly [main: number, edge: number] {
  const [, mid, dark] = b.colours.bottoms;
  const [light, skinMid, skinDark] = b.colours.skin;
  if (b.look.legs === 'skirt') return far ? [skinMid, skinDark] : [light, skinMid];
  return far ? [dark, dark] : [mid, dark];
}

function shoe(b: BodyView, p: LegPlace): void {
  const top = 26 + p.step - p.lift;
  const x = rnd(p.foot - 1);
  const [light, dark] = p.far ? [b.colours.shoes[1], b.colours.shoes[1]] : b.colours.shoes;
  const toe = Math.abs(b.sin) < 0.4 ? 0 : b.sin > 0 ? 1 : -1;
  b.under.row(top, x, x + 1, light);
  b.under.row(top + 1, x + Math.min(0, toe), x + 1 + Math.max(0, toe), dark);
}

function standingLeg(b: BodyView, side: Side): void {
  const p = place(b, side);
  const [main, edge] = legColours(b, p.far);
  const end = 25 + p.step - p.lift;
  for (let y = 21; y <= end; y++) {
    const t = Math.max(0, (y - 22) / Math.max(1, end - 22));
    const x = rnd(p.hip + (p.foot - p.hip) * t - 1);
    const wide = y < 24 && b.look.legs !== 'skirt' ? 3 : 2;
    for (let q = 0; q < wide; q++) b.under.px(x + q, y, q === wide - 1 ? edge : main);
  }
  shoe(b, p);
}

function seatedLeg(b: BodyView, side: Side): void {
  const hip = CX + side * 2 * b.cos;
  const far = -side * b.sin < -0.2;
  const [, mid, dark] = b.colours.bottoms;
  const main = far ? dark : mid;
  const thigh = rnd(hip - 1);
  if (b.cos < -0.2) {
    b.under.row(22, thigh, thigh + 2, main);
    b.under.row(23, thigh, thigh + 2, dark);
    return;
  }
  const knee = rnd(hip + 2.2 * b.sin - 1);
  for (let y = 22; y < 24; y++) b.under.row(y, Math.min(thigh, knee), Math.max(thigh, knee) + 2, main);
  for (let y = 24; y < 26; y++) b.under.row(y, knee, knee + 1, dark);
  const [light, sole] = far ? [b.colours.shoes[1], b.colours.shoes[1]] : b.colours.shoes;
  b.under.row(26, knee, knee + 1, light);
  b.under.row(27, knee - (b.sin < -0.4 ? 1 : 0), knee + 1 + (b.sin > 0.4 ? 1 : 0), sole);
}

export function legs(b: BodyView): void {
  for (const side of b.order) {
    if (b.seated) seatedLeg(b, side);
    else standingLeg(b, side);
  }
}

/** A skirt over the legs: short and flared, or long to the ankle. */
export function skirt(b: BodyView): void {
  const kind = b.look.legs;
  if (kind === 'trousers' || (b.seated && b.cos < -0.2)) return;
  const [light, mid, dark] = b.colours.bottoms;
  const last = kind === 'skirt' ? 25 : 26;
  for (let y = 21; y <= last; y++) {
    const t = (y - 21) / (last - 21);
    const w = 4 + 1.1 * t;
    const half = Math.sqrt((w * b.cos) ** 2 + ((w - 0.9) * b.sin) ** 2);
    const from = rnd(CX - half + b.swing * 1.1 * t * b.sin + b.clothSway * t ** 1.25 + 0.01);
    const to = from + rnd(2 * half) - 1;
    for (let x = from; x <= to; x++) {
      const fold = (x - from) % 3 === 2 && y > 22;
      b.under.px(x, y + (y < 23 ? b.bob : 0), x === to || fold || y === last ? dark : x === from + 1 && y < 24 ? light : mid);
    }
  }
}
