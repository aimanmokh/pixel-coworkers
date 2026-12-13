import { drawSprite, hasSprite, type Recolor } from './atlas';
import { groundPoint, type Item } from './iso-proj';
import { softPool } from './pixel-draw';
import { stepMix } from './pixel-light';
import { drawKeys, drawSnowCap } from './sprite-fx';
import type { StreetLife } from './street-state';
import { drawPoster, drawStopScreen, posterFor } from './street-signs';
import { BEACONS, BIKE_RACKS, hedgeGap, HEDGE_Y, inFrontOfBuilding, LAMP_TOP_PX, LAMPS, SHELTER, SIGN, STREET, STREET_PROPS, streetDepth, STRIP_Y, TREES } from './street-layout';
import { GARDEN_LIGHTS, SITE_PIECES } from './site-garden';
import { vehicleItems } from './street-vehicles';
import type { Vehicle } from './traffic';
import type { Weather } from './weather';
import { gardenPlantLook, streetTreeLook } from './season';

/**
 * Street furniture, trees and vehicles as sortable items, in the same outlined style as the
 * furniture. Every street item sorts by where it stands (foot y, then x), so a lamp behind a bus is
 * never drawn on its roof. Items in front of the building are drawn after it; the rest before. At
 * night each item's `glow` redraws what still gives off light (lamp heads, the shelter's strip
 * light and poster, the entrance sign's mark, the beacons) over the night tint.
 */

export interface StreetItem extends Item {
  /** Drawn after the office (it stands in front of the building on screen). */
  readonly front: boolean;
}

/** What the street is drawn from this frame. */
export interface StreetScene {
  readonly night: boolean;
  readonly t: number;
  readonly now: number;
  readonly month: number;
  readonly weather: Weather;
  /** 1 raining, 0.6 drying, 0 dry (puddles, spray). */
  readonly wet: number;
  /** Street lamps 0 off .. 1 lit (they fade in at dusk, scene-grade.ts); night when absent. */
  readonly lamps?: number;
  readonly life: StreetLife;
  readonly vehicles: readonly Vehicle[];
}

interface Opts {
  readonly frame?: number;
  readonly t?: number;
  readonly recolor?: Recolor;
  readonly recolorKey?: string;
}

function place(name: string, x: number, y: number, w: number, h: number, s: StreetScene, opts: Opts = {}, glow?: Item['glow']): StreetItem {
  const [gx, gy] = groundPoint(x, y);
  const snow = s.weather === 'snow';
  return {
    depth: streetDepth(x, y, w, h),
    front: inFrontOfBuilding(x, y),
    draw: (ctx) => {
      if (!hasSprite(name) || !drawSprite(ctx, name, gx, gy, opts)) return;
      if (snow) drawSnowCap(ctx, name, gx, gy, opts.frame ?? 0);
    },
    ...(glow ? { glow } : {}),
  };
}

const AUTUMN: Recolor = { J: '#f2c46b', K: '#e0913a', L: '#b85c28', '0': '#7a3a1c' };

function treeItems(s: StreetScene): StreetItem[] {
  return TREES.flatMap((tr) => {
    const look = streetTreeLook(s.month, tr.x, tr.y);
    const tree = place(look.sprite, tr.x, tr.y, 1, 1, s, { t: s.t, ...(look.autumn ? { recolor: AUTUMN, recolorKey: 'autumn' } : {}) });
    if (!tr.pit) return [tree];
    return [{ ...place('iso-tree-pit', tr.x, tr.y, 1, 1, s), depth: streetDepth(tr.x, tr.y, 1, 1) - 0.5 }, tree];
  });
}

/** Hedge frames: 0 middle, 1 start cap (closed -x end), 2 end cap (closed +x end). */
function hedgeFrame(x: number): number {
  if (hedgeGap(x + 1)) return 2;
  return hedgeGap(x - 1) ? 1 : 0;
}

/** Planting in this month and weather: blooms only in spring and summer, duller in winter, frosted under snow. */
function plantOpts(s: StreetScene, frame: number): Opts {
  const look = gardenPlantLook(s.month, s.weather === 'snow');
  return look ? { frame, recolor: look.recolor, recolorKey: look.key } : { frame };
}

function hedgeItems(s: StreetScene): StreetItem[] {
  const items: StreetItem[] = [];
  for (let x = STREET.from; x <= STREET.to; x++) if (!hedgeGap(x)) items.push(place('iso-hedge', x, HEDGE_Y, 1, 1, s, plantOpts(s, hedgeFrame(x))));
  return items;
}

/** One parked bike per lead in today, in the lead's colour, earliest first; empty stands after. */
function rackItems(s: StreetScene): StreetItem[] {
  return BIKE_RACKS.map((x, i) => {
    const colour = s.life.bikes[i];
    if (!colour) return place('iso-bike-rack', x, STRIP_Y, 1, 1, s, { frame: 0 });
    const recolor = { B: colour, C: stepMix(colour, '#2a2233', 0.35) };
    return place('iso-bike-rack', x, STRIP_Y, 1, 1, s, { frame: 1, recolor, recolorKey: `bike:${colour}` });
  });
}

/** The lamp head redrawn lit at night (the top 21 sprite rows: the arm and head; the pole stays dark). */
function lampHead(x: number, y: number): (ctx: CanvasRenderingContext2D) => void {
  const [gx, gy] = groundPoint(x, y);
  return (ctx) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx - 16, gy - (LAMP_TOP_PX - 5), 20, 21);
    ctx.clip();
    drawSprite(ctx, 'iso-streetlamp', gx, gy, { frame: 1 });
    ctx.restore();
  };
}

/** Lamp heads show lit from half way through their dusk fade-in. */
const lampsLit = (s: StreetScene): boolean => s.night || (s.lamps ?? 0) >= 0.5;

function lampItems(s: StreetScene): StreetItem[] {
  return LAMPS.map(([x, y]) => place('iso-streetlamp', x, y, 1, 1, s, { frame: lampsLit(s) ? 1 : 0 }, lampHead(x, y)));
}

/** Beacons blink about once a second, day and night. */
const beaconOn = (now: number, i: number): boolean => Math.floor(now / 520 + i) % 2 === 0;

function beaconItems(s: StreetScene): StreetItem[] {
  return BEACONS.map(([x, y], i) => {
    const on = beaconOn(s.now, i);
    const [gx, gy] = groundPoint(x, y);
    return place('iso-beacon', x, y, 1, 1, s, { frame: on ? 1 : 0 }, (ctx) => void (on && drawSprite(ctx, 'iso-beacon-lights', gx, gy)));
  });
}

/** The shelter in two parts (people inside sort between them), its poster and screen, its strip light at night. */
function shelterItems(s: StreetScene): StreetItem[] {
  const { x, y, w, h } = SHELTER;
  const poster = posterFor(s.life.tools, s.now);
  const back = place('iso-bus-stop', x, y, w, 0.7, s, {});
  const [gx, gy] = groundPoint(x, y);
  const [px, py] = groundPoint(x + w / 2, y + h * 0.6);
  return [
    {
      ...back,
      draw: (ctx) => {
        back.draw(ctx);
        drawPoster(ctx, poster);
        drawStopScreen(ctx, s.life.helpersAtWork, s.life.helpersDone);
      },
      glow: (ctx) => {
        drawPoster(ctx, poster, true);
        drawStopScreen(ctx, s.life.helpersAtWork, s.life.helpersDone);
      },
    },
    place('iso-bus-stop-roof', x, y, w, h, s, { frame: s.night ? 1 : 0 }, (ctx) => {
      drawSprite(ctx, 'iso-bus-stop-roof-lights', gx, gy);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      softPool(ctx, px, py, 1.8, '#ffe9a8', 0.34);
      ctx.restore();
    }),
  ];
}

/** The entrance sign: its mustard mark glows at night. */
function signItem(s: StreetScene): StreetItem {
  const [gx, gy] = groundPoint(SIGN.x, SIGN.y);
  return place('iso-sign', SIGN.x, SIGN.y, 1, 1, s, {}, (ctx) => {
    drawKeys(ctx, 'iso-sign', gx, gy, 0, 'x', '#ffe9a8');
    drawKeys(ctx, 'iso-sign', gx, gy, 0, 'y', '#ffcf73');
  });
}

/** The garden beside the building: hedges, benches, beds and bushes. */
function gardenItems(s: StreetScene): StreetItem[] {
  return SITE_PIECES.map((g) => place(g.name, g.x, g.y, g.w, 1, s, g.name === 'iso-bench' ? { frame: g.frame } : plantOpts(s, g.frame)));
}

const GARDEN_SPRITE = { bollard: 'iso-bollard', lamp: 'iso-garden-lamp' } as const;

/** The garden's bollards and plaza lamps: lit at night (and from half way through dusk), their lights redrawn over the night tint. */
function gardenLightItems(s: StreetScene): StreetItem[] {
  const lit = lampsLit(s);
  return GARDEN_LIGHTS.map((l) => {
    const name = GARDEN_SPRITE[l.kind];
    const [gx, gy] = groundPoint(l.x, l.y);
    return place(name, l.x, l.y, 1, 1, s, { frame: lit ? 1 : 0 }, (ctx) => void (lit && drawSprite(ctx, `${name}-lights`, gx, gy)));
  });
}

/** The festoon's hook height on the plaza lamps (px above the ground), how far it sags, and its bulbs. */
const FESTOON = { hook: 44, sag: 9, bulbs: 9, wire: '#2a2233', off: '#cfc6b4', on: ['#ffe39a', '#ffc46b', '#fff2c8'] } as const;

/** A point along the festoon between two lamp heads: t from 0 to 1, sagging in the middle. */
function festoonAt(a: readonly [number, number], b: readonly [number, number], t: number): [number, number] {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t + FESTOON.sag * 4 * t * (1 - t))];
}

/** Fairy lights strung between the two plaza lamps (SITE-F02): a dark wire of bulbs, glowing warm after dusk. */
function fairyLightItem(s: StreetScene): StreetItem | null {
  const lamps = GARDEN_LIGHTS.filter((l) => l.kind === 'lamp');
  if (lamps.length < 2) return null;
  const [p, q] = [lamps[0]!, lamps[lamps.length - 1]!];
  const hook = (l: typeof p): [number, number] => {
    const [gx, gy] = groundPoint(l.x + 0.5, l.y + 0.5);
    return [gx, gy - FESTOON.hook];
  };
  const [a, b] = [hook(p), hook(q)];
  const bulbs = Array.from({ length: FESTOON.bulbs }, (_, k) => festoonAt(a, b, (k + 0.5) / FESTOON.bulbs));
  const lit = lampsLit(s);
  const [x0, x1] = [Math.min(p.x, q.x), Math.max(p.x, q.x) + 1];
  const [y0, y1] = [Math.min(p.y, q.y), Math.max(p.y, q.y) + 1];
  return {
    depth: streetDepth(x0, y0, x1 - x0, y1 - y0) + 0.5,
    front: inFrontOfBuilding(x0, y0),
    draw: (ctx) => {
      ctx.fillStyle = FESTOON.wire;
      for (let i = 0; i <= 48; i++) ctx.fillRect(...festoonAt(a, b, i / 48), 1, 1);
      bulbs.forEach(([bx, by], k) => {
        ctx.fillStyle = lit ? FESTOON.on[k % FESTOON.on.length]! : FESTOON.off;
        ctx.fillRect(bx, by + 1, 1, 2);
      });
    },
    glow: (ctx) => {
      if (!lit) return;
      bulbs.forEach(([bx, by], k) => {
        ctx.fillStyle = FESTOON.on[k % FESTOON.on.length]!;
        ctx.fillRect(bx, by + 1, 1, 2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        softPool(ctx, bx + 0.5, by + 2, 0.18, '#ffd58a', 0.5);
        ctx.restore();
      });
    },
  };
}

/** Lamps, trees (with their pits), the shelter, sign, bins, bike racks, beacons, the far hedge, the garden and the traffic. */
export function streetItems(s: StreetScene): StreetItem[] {
  return [
    ...lampItems(s),
    ...treeItems(s),
    ...shelterItems(s),
    signItem(s),
    ...STREET_PROPS.map(([name, x, y, frame]) => place(name, x, y, 1, 1, s, { frame })),
    ...rackItems(s),
    ...beaconItems(s),
    ...hedgeItems(s),
    ...gardenItems(s),
    ...gardenLightItems(s),
    ...[fairyLightItem(s)].filter((i): i is StreetItem => i !== null),
    ...vehicleItems(s),
  ];
}
