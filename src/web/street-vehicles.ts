import { drawSprite, hasSprite } from './atlas';
import { groundPoint } from './iso-proj';
import { softPool } from './pixel-draw';
import { drawSnowCap } from './sprite-fx';
import { PUDDLES } from './ground-weather';
import { drawBusSign } from './street-signs';
import { streetDepth } from './street-layout';
import { doorsOpen, VEHICLE_SIZE, type Vehicle } from './traffic';
import type { StreetItem, StreetScene } from './iso-street';

/**
 * Vehicles as street items: the right frame (the bus's doors and lit interior, the taxi's roof
 * light), the bus's destination band, hazard lights, spray off the wheels on a wet road and a
 * splash through puddles, snow on the roof; at night headlights with a short beam on the asphalt,
 * tail lights and lit windows drawn over the night tint.
 */

const HAZARD = '#f0b43c';
const SPRAY = 'rgba(214,226,238,0.75)';

function frameOf(v: Vehicle, night: boolean): number {
  if (v.kind === 'bus') return (night ? 2 : 0) + (doorsOpen(v) ? 1 : 0);
  if (v.kind === 'taxi') return night && v.stopAt === null ? 1 : 0;
  return 0;
}

/** Hazards blink about twice a second while they are on. */
const hazardOn = (v: Vehicle, now: number): boolean => now < v.hazardUntil && Math.floor(now / 330) % 2 === 0;

/** Corner blinkers: front corner of the +y side, the +x face, and the rear corner. */
function drawHazards(ctx: CanvasRenderingContext2D, x0: number, y0: number, len: number, wide: number): void {
  ctx.fillStyle = HAZARD;
  for (const [x, y, z] of [[x0 + len, y0 + wide, 9], [x0 + len, y0 + 0.2, 9], [x0 + 0.05, y0 + wide, 10]] as const) {
    const [sx, sy] = groundPoint(x, y);
    ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - z, 2, 2);
  }
}

/** Whether a wheel at tile (x, y) is running through a puddle. */
const inPuddle = (x: number, y: number): boolean => PUDDLES.some((p) => Math.abs(p.x - x) < p.r / 16 && Math.abs(p.y - y) < 0.6);

/** Spray off the near-side wheels on a wet road; a taller splash through a puddle. */
function drawSpray(ctx: CanvasRenderingContext2D, v: Vehicle, x0: number, y0: number, len: number, wide: number, now: number): void {
  ctx.fillStyle = SPRAY;
  for (const wx of [x0 + len * 0.2, x0 + len * 0.8]) {
    const big = inPuddle(wx, y0 + wide);
    const [sx, sy] = groundPoint(wx, y0 + wide);
    const n = big ? 12 : 4;
    for (let k = 0; k < n; k++) {
      const phase = ((now / 90 + k * 37 + v.id * 11) % 10) / 10;
      const back = 3 + k * (big ? 1.6 : 1.2) + phase * 4;
      const up = (big ? 9 : 4) * Math.sin(Math.min(1, (k + 1) / n) * Math.PI) * (1 - phase * 0.4);
      ctx.fillRect(Math.round(sx - back), Math.round(sy + back / 2 - up), 1, 1);
    }
  }
}

/** Headlight light on the road ahead: two soft warm pools, brighter near the lamps. */
function drawBeam(ctx: CanvasRenderingContext2D, x0: number, y0: number, len: number, wide: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [ahead, r, a] of [[1.2, 1.0, 0.2], [2.8, 1.4, 0.12]] as const) {
    const [bx, by] = groundPoint(x0 + len + ahead, y0 + wide / 2);
    softPool(ctx, bx, by, r, '#ffe9a8', a);
  }
  ctx.restore();
}

function lightsFrame(v: Vehicle, s: StreetScene): number {
  if (v.kind === 'bus') return doorsOpen(v) ? 1 : 0;
  if (v.kind === 'taxi') return frameOf(v, s.night);
  return v.kind === 'sweeper' ? Math.floor(s.t / 166) % 2 : 0;
}

function vehicleItem(v: Vehicle, s: StreetScene): StreetItem {
  const [len, wide] = VEHICLE_SIZE[v.kind];
  const [x0, y0] = [v.x - len / 2, v.y - wide / 2];
  const name = `iso-${v.kind}`;
  const frame = frameOf(v, s.night);
  const [gx, gy] = groundPoint(x0, y0);
  const animated = v.kind === 'sweeper' || v.kind === 'bike';
  const opts = animated ? (v.speed > 0.2 ? { t: s.t } : { frame: 0 }) : { frame };
  return {
    depth: streetDepth(x0, y0, len, wide),
    front: true,
    draw: (ctx) => {
      if (!hasSprite(name)) return;
      drawSprite(ctx, name, gx, gy, opts);
      if (s.weather === 'snow') drawSnowCap(ctx, name, gx, gy, opts.frame ?? 0, s.night);
      if (v.kind === 'bus') drawBusSign(ctx, v, x0, y0, wide);
      if (hazardOn(v, s.now)) drawHazards(ctx, x0, y0, len, wide);
      if (s.wet > 0 && v.speed > 1) drawSpray(ctx, v, x0, y0, len, wide, s.now);
    },
    glow: (ctx) => {
      drawBeam(ctx, x0, y0, len, wide);
      const lights = `${name}-lights`;
      if (hasSprite(lights)) drawSprite(ctx, lights, gx, gy, { frame: lightsFrame(v, s) });
      if (v.kind === 'bus') drawBusSign(ctx, v, x0, y0, wide);
      if (hazardOn(v, s.now)) drawHazards(ctx, x0, y0, len, wide);
    },
  };
}

export function vehicleItems(s: StreetScene): StreetItem[] {
  return s.vehicles.map((v) => vehicleItem(v, s));
}
