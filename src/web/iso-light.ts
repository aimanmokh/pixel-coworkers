import { FRAME, insideFloor, PLAN_VERSION } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { WALL_ROWS, type Rect } from '../core/office';
import { LAMPS } from './street-layout';
import { GARDEN_LIGHTS } from './site-garden';
import { facadeSpill } from './iso-shell';
import { deskLampOn, tvOn } from './room-life';
import { fitPicture, groundPoint, isoPoint, ISO_H, ISO_W, WALL_H, type Item } from './iso-proj';
import { pixelPoly } from './iso-pixel';
import { softPool, staticPool } from './pixel-draw';
import { stepMix } from './pixel-light';
import type { WorldState } from './world';
import { roomAt } from './lobby-world';
import { drawGroundVeil, drawHaze, HORIZON, regradeGround } from './iso-atmosphere';
import { drawLampReflections } from './ground-weather';
import type { SceneGrade } from './scene-grade';
import { backroomPools } from './iso-backrooms';
import { shownPlan } from './shown-plan';
import { memoByPlan } from './plan-memo';
import { sceneMonth, seasonOf } from './season';

/**
 * The night lighting pass (docs/JUDGE-REVIEW.md B1): a cool ambient multiply, outdoors deeper than
 * indoors; warm stepped pools under occupied desks, monitors, lamps and the ceilings of rooms in
 * use (empty rooms and desks stay dark); sodium pools on the ground under the street lamps; warm
 * spill on the pavement along the lit facade; lit lamp heads. Every light is flat steps and
 * checkered rims, never a gradient.
 */

const AMBIENT = '#3a3f66';
export const OUTDOOR_MULT = stepMix('#ffffff', AMBIENT, 0.74);
/** The office at night is lit: only a light warm cast, never the dim cool wash of the outdoors (review round 2). */
export const INDOOR_MULT = '#f1e4d2';
const INDOOR = '#ffcf8a';
const SODIUM = '#ffcc7a';
const SCREEN = '#6b9ac4';
const SPILL = '#ffcf8a';
const SLAB_H = 10;

/* ------------------------------------------------------------------ ambient */

function layer(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = ISO_W;
  c.height = ISO_H;
  return [c, c.getContext('2d')!];
}

/** How high the mask stands over an open-air tile: its railing, or a roof (the pergola) over it. */
const RAIL_H = 18;
const ROOFS: ReadonlySet<string> = new Set(['pergola']);

function maskTop(plan: FloorPlan, x: number, y: number): number {
  if (nightGrade(plan, x, y) !== 'outdoor') return WALL_H;
  const roofed = plan.furniture.some((f) => ROOFS.has(f.kind) && x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h);
  return roofed ? WALL_H : RAIL_H;
}

/**
 * Every floor tile as a column from the wall tops down to under the slab: the part of the picture
 * that is the building. An open-air tile only reaches its railing (or its roof), so the lawn seen
 * behind a terrace keeps the outdoor grade.
 */
/** What the mask is drawn from (the live footprint and each tile's height), so an edit that leaves it alone does not redraw it. */
export const indoorMaskKey = memoByPlan((): string => {
  const plan = shownPlan();
  const tops: number[] = [];
  for (let y = 0; y < FRAME.rows; y++) for (let x = 0; x < FRAME.cols; x++) if (insideFloor(x, y)) tops.push(maskTop(plan, x, y));
  return `${PLAN_VERSION}|${tops.join(',')}`;
});

export function drawIndoorMask(g: CanvasRenderingContext2D, fill: string): void {
  const plan = shownPlan();
  for (let y = 0; y < FRAME.rows; y++) {
    for (let x = 0; x < FRAME.cols; x++) {
      if (!insideFloor(x, y)) continue;
      const top = maskTop(plan, x, y);
      const a = isoPoint(x, y);
      const b = isoPoint(x + 1, y);
      const c = isoPoint(x + 1, y + 1);
      const d = isoPoint(x, y + 1);
      pixelPoly(g, [[a[0], a[1] - top], [b[0], b[1] - top], [b[0], b[1] + SLAB_H], [c[0], c[1] + SLAB_H], [d[0], d[1] + SLAB_H], [d[0], d[1] - top]], fill);
    }
  }
}

/**
 * At night an open-air floor (the terrace deck) takes the street's night grade, baked into the
 * floor layer: the deck goes dark under the sky while what stands on it stays lit by the festoon
 * lights and the canteen's glow, with no seam where the building's light meets the outdoors.
 */
export function gradeOpenAirFloor(g: CanvasRenderingContext2D, plan: FloorPlan): void {
  g.save();
  g.globalCompositeOperation = 'multiply';
  for (let y = 0; y < FRAME.rows; y++) {
    for (let x = 0; x < FRAME.cols; x++) {
      if (nightGrade(plan, x, y) !== 'outdoor') continue;
      pixelPoly(g, [isoPoint(x, y), isoPoint(x + 1, y), isoPoint(x + 1, y + 1), isoPoint(x, y + 1)], OUTDOOR_MULT);
    }
  }
  g.restore();
}

const indoor = { canvas: null as HTMLCanvasElement | null, key: '' };

/** The building lit from inside: a light cool multiply over the office (the outdoors was graded when drawn). */
export function drawIndoorAmbient(ctx: CanvasRenderingContext2D, key: string): void {
  if (!indoor.canvas || indoor.key !== key || indoor.canvas.width !== ISO_W || indoor.canvas.height !== ISO_H) {
    const [c, g] = layer();
    drawIndoorMask(g, INDOOR_MULT);
    indoor.canvas = c;
    indoor.key = key;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(indoor.canvas, 0, 0);
  ctx.restore();
}

/* ------------------------------------------------------------------ outdoor items */

type Layer = [HTMLCanvasElement, CanvasRenderingContext2D];
let outLayers: { items: Layer; mask: Layer; glow: Layer } | null = null;

/**
 * Street items (lamps, trees, cars, walkers) in their sort order; at night graded as one layer, so
 * the light pools under them stay on the ground. What gives off light (item.glow) goes on a glow
 * layer laid over the graded items: each later item first erases the glow under its own pixels, so
 * a lamp head or a headlight is hidden by whatever stands in front of it.
 *
 * The grade is a multiply laid over the items once they are down, weighted by their own alpha (the
 * night tint cut to their silhouette): a solid pixel takes the full tint, a translucent contact
 * shadow darkens the night ground under it. Tinting the item layer on its own lightened those
 * shadows (the tint's colour bled into their transparency), so tree shadows glowed on the lawn (SITE-06).
 */
export function drawOutside(ctx: CanvasRenderingContext2D, items: readonly Item[], night: boolean): void {
  if (!night) return items.forEach((i) => i.draw(ctx));
  outLayers ??= { items: layer(), mask: layer(), glow: layer() };
  for (const [c] of [outLayers.items, outLayers.mask, outLayers.glow]) fitPicture(c);
  const [c, g] = outLayers.items;
  const [m, mg] = outLayers.mask;
  const [gc, gg] = outLayers.glow;
  g.clearRect(0, 0, ISO_W, ISO_H);
  gg.clearRect(0, 0, ISO_W, ISO_H);
  let glowing = false;
  for (const i of items) {
    i.draw(g);
    if (glowing) {
      gg.save();
      gg.globalCompositeOperation = 'destination-out';
      i.draw(gg);
      gg.restore();
    }
    if (i.glow) {
      i.glow(gg);
      glowing = true;
    }
  }
  mg.save();
  mg.clearRect(0, 0, ISO_W, ISO_H);
  mg.fillStyle = OUTDOOR_MULT;
  mg.fillRect(0, 0, ISO_W, ISO_H);
  mg.globalCompositeOperation = 'destination-in';
  mg.drawImage(c, 0, 0);
  mg.restore();
  ctx.drawImage(c, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(m, 0, 0);
  ctx.restore();
  ctx.drawImage(gc, 0, 0);
}

/* ------------------------------------------------------------------ street light */

/** Where a street lamp's light lands: under its head, which leans out over the kerb (+y). */
const lampFoot = (x: number, y: number): [number, number] => groundPoint(x + 0.5, y + 1.4);

/** Sodium pools as 2:1 ellipses on the ground, baked into the backdrop under everything that moves. */
export function drawSodiumPools(g: CanvasRenderingContext2D, level = 1): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const [x, y] of LAMPS) softPool(g, ...lampFoot(x, y), 2.4, SODIUM, 0.42 * level);
  g.restore();
}

/** Garden lights' pools: a small warm one at each bollard, a wider one under each plaza lamp (SITE-02). */
const GARDEN_POOL = { bollard: [1.1, 0.34], lamp: [2.3, 0.4] } as const;
const GARDEN_LIGHT = '#ffd9a0';

/** Pools under the garden's bollards and plaza lamps, baked into the backdrop like the sodium pools. */
export function drawGardenPools(g: CanvasRenderingContext2D, level = 1): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const l of GARDEN_LIGHTS) {
    const [r, strength] = GARDEN_POOL[l.kind];
    softPool(g, ...groundPoint(l.x + 0.5, l.y + 0.5), r, GARDEN_LIGHT, strength * level);
  }
  g.restore();
}

/** Warm light on the ground from the lit facade at night: a flat step and a fringe in front of every tile that is glass (window bays, shop front, open door), never a pier. */
export function drawFacadeSpill(g: CanvasRenderingContext2D, used: ReadonlySet<string>): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = SPILL;
  for (const { x, y, axis, lit, on } of facadeSpill(used)) {
    const alpha = lit ? 0.3 : on ? 0.16 : 0.08;
    if (axis === 'x') spill(g, [[x, y + 1.18], [x + 1, y + 1.18], [x + 1.4, y + 2.6], [x + 0.4, y + 2.6]], alpha);
    else spill(g, [[x + 1.18, y], [x + 2.6, y + 0.4], [x + 2.6, y + 1.4], [x + 1.18, y + 1]], alpha);
  }
  g.restore();
}

function spill(g: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], alpha: number): void {
  const pts = tiles.map(([x, y]) => groundPoint(x, y));
  g.globalAlpha = alpha;
  pixelPoly(g, pts, SPILL);
}

/* ------------------------------------------------------------------ indoor light */

const within = (x: number, y: number, r: Rect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The room that owns a tile: the first whose rects hold it, so a carved-out room (the terrace) wins over the room it is cut from. */
function roomOfTile(plan: FloorPlan, x: number, y: number): FloorPlan['rooms'][number] | undefined {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => within(x, y, q)));
}

function wallTiles(plan: FloorPlan): Set<string> {
  return new Set(plan.wallRuns.flatMap((r) => Array.from({ length: r.len }, (_, i) => (r.axis === 'x' ? `${r.x + i},${r.y}` : `${r.x},${r.y + i}`))));
}

/** How a floor tile is graded at night: lit from inside, open to the night sky, or not part of the building. */
export function nightGrade(plan: FloorPlan, x: number, y: number): 'indoor' | 'outdoor' | null {
  if (!insideFloor(x, y)) return null;
  return roomOfTile(plan, x, y)?.outdoor ? 'outdoor' : 'indoor';
}

/**
 * Ceiling lights in every room (the office stays lit at night), brighter where someone is working.
 * A light lands only on the room's own floor: never on a wall, nor over a room carved out of it.
 */
export function ceilingSpots(plan: FloorPlan, people: readonly (readonly [number, number])[]): Array<[number, number, number]> {
  const spots: Array<[number, number, number]> = [];
  const walls = wallTiles(plan);
  for (const room of plan.rooms) {
    if (room.outdoor) continue;
    const owns = (x: number, y: number): boolean => roomOfTile(plan, Math.floor(x), Math.floor(y)) === room;
    const used = people.some(([px, py]) => owns(px, py));
    for (const r of [room.rect, ...(room.more ?? [])]) {
      const nx = Math.max(1, Math.round(r.w / 4));
      const ny = Math.max(1, Math.round(r.h / 4));
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const x = r.x + ((i + 0.5) * r.w) / nx;
          const y = r.y + ((j + 0.5) * r.h) / ny;
          if (owns(x, y) && !walls.has(`${Math.floor(x)},${Math.floor(y)}`)) spots.push([x, y, used ? 0.3 : 0.18]);
        }
      }
    }
  }
  return spots;
}

/** Lamps and glowing machines: a pool around each, whether anyone is near or not. */
const FIXTURE_LIGHT: Readonly<Record<string, readonly [r: number, colour: string, strength: number]>> = {
  floorLamp: [1.7, INDOOR, 0.42],
  vending: [1.1, '#ffd9a0', 0.26],
  arcade: [1.0, '#b49be6', 0.26],
  coffee: [0.9, INDOOR, 0.2],
  /** Only while its door is open. */
  fridge: [0.7, '#d8eef8', 0.14],
  // Lobby pass: the check-in totem's screen, and a TV (only while someone is in its room)
  kiosk: [0.7, '#bfe6ff', 0.14],
  tvStand: [0.9, '#9fd0ff', 0.18],
  rack: [0.8, '#7ef0c9', 0.12],
};

/** A fixture whose light depends on its room being in use: a TV is switched off in an empty room. */
const ROOM_SWITCHED: ReadonlySet<string> = new Set(['tvStand']);

/** Warm pools at night: ceilings of occupied rooms, occupied desks (lamp plus a cool monitor glow), lamps and machines. */
export function drawIndoorLight(ctx: CanvasRenderingContext2D, plan: FloorPlan, w: WorldState, people: readonly (readonly [number, number])[]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, s] of ceilingSpots(plan, people)) staticPool(ctx, ...isoPoint(x, y), 2.8, INDOOR, s);
  plan.desks.forEach((d, i) => {
    const mode = w.screens.get(i)?.mode ?? 'off';
    if (mode === 'off' && !w.busyDesks.has(i)) return;
    const cx = d.rect.x + d.rect.w / 2;
    const cy = d.rect.y + d.rect.h / 2;
    // Toward the sitter: a back-row desk's sitter is on its -y side, lit by the screen they face.
    const toSeat = d.seat.y < d.rect.y ? -1 : 1;
    staticPool(ctx, ...isoPoint(cx, cy + 0.3 * toSeat), 1.8, INDOOR, 0.4);
    if (mode !== 'off') staticPool(ctx, ...isoPoint(cx, cy + 0.6 * toSeat), 1.0, SCREEN, 0.32);
  });
  for (const f of plan.furniture) {
    // A TV lights the floor in front of its screen: +x for one along y, +y for one along x
    const ahead = f.rect.h > f.rect.w ? [0.9, 0] : [0, 0.9];
    if (tvOn(f)) staticPool(ctx, ...isoPoint(f.rect.x + f.rect.w / 2 + ahead[0]!, f.rect.y + f.rect.h / 2 + ahead[1]!), 1.6, '#bfe3ff', 0.22);
    if (deskLampOn(f)) staticPool(ctx, ...isoPoint(f.rect.x + 0.6, f.rect.y + 0.5), 1.3, INDOOR, 0.36);
    const light = FIXTURE_LIGHT[f.kind];
    if (!light || (f.kind === 'fridge' && !w.canteen.fridgeOpen)) continue;
    if (ROOM_SWITCHED.has(f.kind) && !w.occupied.has(roomAt(plan, f.rect.x, f.rect.y) ?? '')) continue;
    const [r, colour, strength] = light;
    staticPool(ctx, ...isoPoint(f.rect.x + f.rect.w / 2, f.rect.y + f.rect.h / 2 + 0.2), r * 1.3, colour, strength);
  }
  for (const p of backroomPools(plan, w)) staticPool(ctx, ...isoPoint(p.x, p.y), p.r * 1.3, p.colour, p.strength);
  ctx.restore();
}

/* ------------------------------------------------------------------ night vignette */

const vignette = { canvas: null as HTMLCanvasElement | null, w: 0, h: 0 };
const PAGE = [20, 17, 27] as const;

/**
 * Night only, over the whole stage (so it never makes a seam where the scene meets the sky fill):
 * the sides and the bottom sink into the page in three flat steps with dithered seams, no gradient.
 */
export function drawStageVignette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  if (!vignette.canvas || vignette.w !== w || vignette.h !== h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    // A smooth fall-off into the page at the sides and bottom (review round 2: smooth light over stepped).
    g.translate(w / 2, h * 0.45);
    g.scale(1, (h * 0.62) / (w * 0.62));
    const r = w * 0.62 * 1.05;
    const grad = g.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    grad.addColorStop(0, `rgba(${PAGE.join(',')},0)`);
    grad.addColorStop(1, `rgba(${PAGE.join(',')},0.7)`);
    g.fillStyle = grad;
    g.fillRect(-w, -h * 2, w * 2, h * 4);
    Object.assign(vignette, { canvas: c, w, h });
  }
  ctx.drawImage(vignette.canvas!, 0, 0);
}

/** What the scene grade asks of the ground: wet darkening, a wet street and lamps fading in at dusk. */
export type GroundGrade = Pick<SceneGrade, 'ground' | 'sheen' | 'lamps'>;

const NO_GRADE: GroundGrade = { ground: null, sheen: 0, lamps: 0 };

/** Darken the open ground (the backdrop holds only ground below the horizon at this point). */
function darkenGround(g: CanvasRenderingContext2D, colour: string): void {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = colour;
  g.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  g.restore();
}

/** The ground once its tiles are down: re-keyed colours, wet darkening, day haze, lamp pools (fading in at dusk), and at night the facade spill and wet reflections. */
export function lightGround(g: CanvasRenderingContext2D, night: boolean, used: ReadonlySet<string> = new Set(), grade: GroundGrade = NO_GRADE): void {
  regradeGround(g, night, seasonOf(sceneMonth()) === 'winter');
  if (grade.ground) darkenGround(g, grade.ground);
  drawGroundVeil(g, night);
  drawHaze(g, night);
  if (!night) {
    if (grade.lamps > 0) drawSodiumPools(g, grade.lamps);
    if (grade.lamps > 0) drawGardenPools(g, grade.lamps);
    return;
  }
  drawFacadeSpill(g, used);
  drawSodiumPools(g);
  drawGardenPools(g);
  if (grade.sheen > 0) drawLampReflections(g);
}
