import { FLOOR_COUNT, FLOORS } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { ROWS, TILE, type Furniture, type FurnitureKind, type Slot } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { drawBody, personRecolor } from './body';
import type { Character } from './character';
import { drawIsoPerson } from './iso-person';
import { drawBox, isoPoint, ISO_H, ISO_W, setDrawLevel, sortItems, STOREY, type Block, type Item } from './iso-proj';
import { drawClosedStorey, drawGround, drawNightGlow, drawSky, outsideItems } from './iso-outside';
import { drawCab, drawFloor, drawShaft, drawSlabs, drawWallDecor, interiorWallItems, liftDoorItems, LiftDoors, outerWallItems, setShellFloor, sillItems } from './iso-shell';
import { BOSS_PALETTE, type Pose } from './person';
import { isNight, type WorldState } from './world';

export { ISO_H, ISO_W, isoPoint, projectWorld } from './iso-proj';

/**
 * Isometric view of Bullpen Tower: sky and street, the closed ground floor,
 * and the open office floor above it. The grid, characters and furniture are
 * the same as the plan in core/office; only the drawing is projected 2:1.
 */

const BLOCKS: Partial<Record<FurnitureKind, Block>> = {
  desk: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  shelf: { top: '#8a6142', left: '#6b4a33', right: '#4e3524', height: 34 },
  cabinet: { top: '#b9c0cc', left: '#8d95a6', right: '#6d7486', height: 30 },
  terminal: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  rack: { top: '#4c4566', left: '#2d2a38', right: '#1f1c28', height: 40 },
  plant: { top: '#5fb36f', left: '#3f8f55', right: '#2e6e3f', height: 22 },
  bossDesk: { top: '#7a5038', left: '#5b3a29', right: '#432a1d', height: 13 },
  archive: { top: '#d9a46b', left: '#c08a52', right: '#9c6b3c', height: 12 },
  mail: { top: '#a87850', left: '#7d5a3c', right: '#5e4029', height: 12 },
  coffee: { top: '#b9bdc7', left: '#8a8f9c', right: '#6c7180', height: 14 },
  table: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 11 },
  bench: { top: '#b08a62', left: '#8d6b4a', right: '#6b4f36', height: 11 },
  coatrack: { top: '#7e573a', left: '#5e4029', right: '#4a3020', height: 26 },
  kiosk: { top: '#6b6380', left: '#4a4458', right: '#36314a', height: 14 },
  printer: { top: '#e2ded6', left: '#d4d0c8', right: '#a8a49c', height: 12 },
  easel: { top: '#f7f6f0', left: '#d9cfb8', right: '#b5a88c', height: 26 },
  glass: { top: '#cfe9f3', left: '#a8d4e4', right: '#8bbfd3', height: 30 },
  sofa: { top: '#4f6ea8', left: '#3f5a8c', right: '#30466e', height: 12 },
  fridge: { top: '#e8ecef', left: '#cfd5da', right: '#aab2ba', height: 34 },
  cooler: { top: '#cfe9f3', left: '#a8d4e4', right: '#8bbfd3', height: 24 },
};

const ISO_SPRITE: Partial<Record<FurnitureKind, string>> = {
  desk: 'iso-desk',
  plant: 'iso-plant',
  cabinet: 'iso-cabinet',
  rack: 'iso-server-rack',
  bossDesk: 'iso-boss-desk',
  table: 'iso-meeting-table',
  coffee: 'iso-coffee-counter',
  shelf: 'iso-bookshelf',
  archive: 'iso-archive',
  mail: 'iso-mail',
  terminal: 'iso-terminal',
  coatrack: 'iso-coatrack',
  kiosk: 'iso-kiosk',
  printer: 'iso-printer',
  easel: 'iso-easel',
  sofa: 'iso-sofa',
  fridge: 'iso-fridge',
  cooler: 'iso-water-cooler',
  dogbed: 'iso-dog-bed',
  armchair: 'iso-armchair',
  reception: 'iso-reception-desk',
  pingpong: 'iso-pingpong',
  arcade: 'iso-arcade',
  beanbag: 'iso-beanbag',
  vending: 'iso-vending',
  canteenTable: 'iso-canteen-table',
};

function deskFrame(index: number, w: WorldState): number {
  const mode = w.screens.get(index)?.mode ?? 'off';
  return mode === 'code' || mode === 'term' ? 2 : mode === 'off' ? 0 : 1;
}

/** Which frame a stateful prop shows; undefined lets the sprite animate on its own clock. */
function stateFrame(f: Furniture, w: WorldState): number | undefined {
  switch (f.kind) {
    case 'desk':
      return deskFrame(f.desk ?? 0, w);
    case 'terminal':
      return w.terminalBusy ? 2 : 1;
    case 'mail':
      return w.mailBusy ? 1 : 0;
    case 'archive':
      return w.archived > 0 && w.t % 20_000 < 2_000 ? 1 : 0;
    case 'coatrack':
      return Math.min(2, w.coats.length);
    case 'kiosk':
      return w.kioskBusy ? 1 : 0;
    case 'printer':
      return w.printBusy ? 1 + (Math.floor(w.t / 700) % 2) : 0;
    case 'easel':
      return w.studioBusy ? 2 : 1;
    case 'fridge':
    case 'sofa':
    case 'armchair':
    case 'canteenTable':
      return 0;
    case 'reception':
      return 1;
    case 'beanbag':
      return (f.rect.x + f.rect.y) % 3;
    default:
      return undefined;
  }
}

/** Repeating segments (glass along y, bench along x): first, middle and last pieces. */
function drawSegments(ctx: CanvasRenderingContext2D, f: Furniture, sprite: string): void {
  const { x, y, w, h } = f.rect;
  const n = f.kind === 'bench' ? w : h;
  for (let i = 0; i < n; i++) {
    const [sx, sy] = f.kind === 'bench' ? isoPoint(x + i, y) : isoPoint(x, y + i);
    drawSprite(ctx, sprite, sx, sy, { frame: i === 0 ? 1 : i === n - 1 ? 2 : 0 });
  }
}

function drawDogBed(ctx: CanvasRenderingContext2D, f: Furniture, t: number): void {
  const [x, y] = isoPoint(f.rect.x, f.rect.y);
  drawSprite(ctx, 'iso-dog-bed', x, y);
  if (hasSprite('iso-dog-sleep')) drawSprite(ctx, 'iso-dog-sleep', x, y + 8, { t });
}

function drawFurniture(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  const { x, y, w: fw, h: fh } = f.rect;
  const sprite = f.kind === 'glass' ? 'iso-glass' : f.kind === 'bench' ? 'iso-bench' : ISO_SPRITE[f.kind];
  if (sprite && hasSprite(sprite)) {
    if (f.kind === 'glass' || f.kind === 'bench') return drawSegments(ctx, f, sprite);
    if (f.kind === 'dogbed') return drawDogBed(ctx, f, w.t);
    if (f.kind === 'cabinet') {
      for (let i = 0; i < fh; i += 2) {
        const [cx, cy] = isoPoint(x, y + i);
        drawSprite(ctx, sprite, cx, cy, { frame: i === 0 && w.cabinetBusy ? 1 : 0 });
      }
      return;
    }
    const [ax, ay] = isoPoint(x, y);
    const frame = stateFrame(f, w);
    const tint = TINT[f.kind];
    const look = tint ? { recolor: tint, recolorKey: `tint:${f.kind}` } : {};
    if (drawSprite(ctx, sprite, ax, ay, frame === undefined ? { t: w.t, ...look } : { frame, ...look })) return;
  }
  const block = BLOCKS[f.kind];
  if (block) drawBox(ctx, x, y, fw, fh, block);
}

function furnitureItem(f: Furniture, w: WorldState): Item | null {
  if (f.kind === 'bossChair') return null;
  const { x, y, w: fw, h: fh } = f.rect;
  return { depth: x + fw - 1 + y + fh - 1 + 0.9, box: [x, y, x + fw, y + fh], draw: (ctx) => drawFurniture(ctx, f, w) };
}

/** Low cubicle panels round each desk: back and left panels behind it, right panel in front. */
function cubicleItems(plan: FloorPlan): Item[] {
  return plan.desks.flatMap((d, i) => {
    const { x, y } = d.rect;
    const at = (): [number, number] => isoPoint(x, y);
    return [
      { depth: x + y - 0.5, box: [x, y - 0.1, x + 3, y] as const, draw: (ctx: CanvasRenderingContext2D) => void drawSprite(ctx, 'iso-cubicle-back', ...at(), { frame: i % 3 === 0 ? 1 : 0, recolor: CUBICLE, recolorKey: 'cubicle' }) },
      { depth: x + 3 + y + 1.5, box: [x + 3, y, x + 3.1, y + 2] as const, draw: (ctx: CanvasRenderingContext2D) => void drawSprite(ctx, 'iso-cubicle-sides', ...at(), { recolor: CUBICLE, recolorKey: 'cubicle' }) },
    ];
  });
}

/** Seats that sit on a canteen bench (the row just above or below a canteen table) rather than a chair. */
function onBench(plan: FloorPlan, s: Slot): boolean {
  return plan.furniture.some((f) => f.kind === 'canteenTable' && s.x >= f.rect.x && s.x < f.rect.x + f.rect.w && (s.y === f.rect.y - 1 || s.y === f.rect.y + 1));
}

/** A bench under each row of bench seats (people sit on them, so they never block). */
function benchItems(plan: FloorPlan): Item[] {
  return plan.furniture
    .filter((f) => f.kind === 'canteenTable')
    .flatMap((f) => [f.rect.y - 1, f.rect.y + 1].map((y) => ({ x: f.rect.x, y })))
    .filter(({ x, y }) => plan.seats.some((s) => s.y === y && s.x >= x && s.x < x + 3))
    .map(({ x, y }) => ({
      depth: x + y + 0.1,
      draw: (ctx: CanvasRenderingContext2D) => void drawSprite(ctx, 'iso-canteen-bench', ...isoPoint(x, y), { recolor: OAK, recolorKey: 'oak' }),
    }));
}

function chairItem(x: number, y: number, back: boolean): Item {
  return {
    depth: x + y + (back ? 0.6 : 0.2),
    draw: (ctx) => {
      const [ax, ay] = isoPoint(x, y);
      if (hasSprite('iso-chair') && drawSprite(ctx, 'iso-chair', ax, ay, { frame: back ? 0 : 1, recolor: CHAIR, recolorKey: 'chair' })) return;
      const [cx, cy] = isoPoint(x + 0.5, y + 0.5);
      ctx.fillStyle = '#1b1622';
      ctx.fillRect(cx - 6, cy - 13, 12, 9);
      ctx.fillStyle = '#3b5fa0';
      ctx.fillRect(cx - 5, cy - 12, 10, 7);
    },
  };
}

function bossItems(plan: FloorPlan, w: WorldState): Item[] {
  const chair = plan.furniture.find((f) => f.kind === 'bossChair');
  if (!chair) return [];
  const { x: bx, y: by } = chair.rect;
  return [{
    depth: bx + by + 0.8,
    draw: (g) => {
      const [x, y] = isoPoint(bx + 0.5, by + 0.5);
      if (hasSprite('iso-person-sit-idle-se')) {
        drawSprite(g, 'iso-person-sit-idle-se', x, y, { t: w.t, flip: w.bossLook !== 'right', recolor: personRecolor(BOSS_PALETTE), recolorKey: 'boss' });
        return;
      }
      const pose: Pose = { dir: 'down', step: 0, seated: true, arms: 'down', frame: 0, headDown: false, lift: 0, blink: w.t % 4000 < 150 };
      drawBody(g, x, y, pose, BOSS_PALETTE, { key: 'boss', t: w.t, badge: null });
    },
  }];
}

export interface IsoScene {
  readonly people: readonly { readonly c: Character; readonly pose: Pose }[];
  readonly now: number;
  drawPerson(ctx: CanvasRenderingContext2D, c: Character, pose: Pose, x: number, y: number): void;
}

const doors = new LiftDoors();
let lastFrame = 0;

/** Floor-local tile position of a person, and their storey. */
const tileOf = (c: Character): [number, number] => [c.x / TILE, (c.y - 6) / TILE - c.level() * ROWS];
const nearLift = (c: Character): boolean => {
  const [x, y] = tileOf(c);
  return x >= 31.5 && y >= 2.5 && y <= 6.5;
};
const inMeeting = (c: Character): boolean => {
  const [x, y] = tileOf(c);
  return c.level() === 1 && x >= 16 && x < 25 && y >= 17 && y < 26;
};

function officeItems(plan: FloorPlan, w: WorldState, people: IsoScene['people'], scene: IsoScene, night: boolean): Item[] {
  return [
    ...outerWallItems(night, people.map(({ c }) => tileOf(c))),
    ...plan.furniture.map((f) => furnitureItem(f, w)).filter((i): i is Item => i !== null),
    ...plan.desks.map((d) => chairItem(d.seat.x, d.seat.y, true)),
    ...plan.seats.filter((s) => !onBench(plan, s)).map((s) => chairItem(s.x, s.y, s.face === 'up')),
    ...cubicleItems(plan),
    ...benchItems(plan),
    ...interiorWallItems(people.map(({ c }) => tileOf(c))),
    ...bossItems(plan, w),
    ...sillItems(),
    ...liftDoorItems(doors),
    ...people.map(({ c, pose }) => {
      const [x, y] = tileOf(c);
      return { depth: x + y, box: [x - 0.45, y - 0.45, x + 0.45, y + 0.45] as const, draw: (g: CanvasRenderingContext2D) => drawIsoPerson(g, c, pose, scene.now, (px, py) => scene.drawPerson(g, c, pose, px, py)) };
    }),
  ];
}

/** The glass lift up the side of the tower: every storey's shaft, the cab and whoever is riding it. */
function drawLift(ctx: CanvasRenderingContext2D, scene: IsoScene, focus: number): void {
  const riders = scene.people.map((p) => ({ ...p, ride: p.c.riding(scene.now) })).filter((p) => p.ride !== null);
  for (let l = 0; l < FLOOR_COUNT; l++) drawShaft(ctx, l, 'back');
  const cabLevel = riders[0]?.ride ? riders[0].ride.from + (riders[0].ride.to - riders[0].ride.from) * riders[0].ride.p : focus;
  drawCab(ctx, cabLevel, riders.length > 0 || doors.frame() > 0);
  for (const { c, pose, ride } of riders) {
    const lift = (ride!.to - ride!.from) * ride!.p * STOREY;
    ctx.save();
    ctx.translate(0, -Math.round(lift));
    drawIsoPerson(ctx, c, { ...pose, moving: false, seated: false }, scene.now, (px, py) => scene.drawPerson(ctx, c, pose, px, py));
    ctx.restore();
  }
  for (let l = 0; l < FLOOR_COUNT; l++) drawShaft(ctx, l, 'front');
}

/** Render the building into `ctx` (an ISO_W x ISO_H canvas) with storey `focus` opened up. */
export function drawIsoWorld(ctx: CanvasRenderingContext2D, w: WorldState, scene: IsoScene, focus: number): void {
  const dt = Math.min(0.1, Math.max(0, (scene.now - lastFrame) / 1000));
  lastFrame = scene.now;
  const here = scene.people.filter(({ c }) => c.level() === focus && !c.riding(scene.now));
  doors.update(dt, here.some(({ c }) => nearLift(c)));
  const night = isNight(w.hour);
  drawSky(ctx, w.hour);
  drawGround(ctx);
  for (let l = 0; l < focus; l++) drawClosedStorey(ctx, l, night);
  outsideItems(night, w.t).sort((a, b) => a.depth - b.depth).forEach((i) => i.draw(ctx));
  const plan = FLOORS[focus]!;
  setDrawLevel(focus);
  setShellFloor(focus);
  drawFloor(ctx);
  drawSlabs(ctx);
  const decor: Item[] =
    focus === 1 ? [{ depth: 40, box: [1, 1.85, 33, 2], draw: (g) => drawWallDecor(g, w, scene.people.some(({ c }) => inMeeting(c))) }] : [];
  sortItems([...officeItems(plan, w, here, scene, night), ...decor]).forEach((i) => i.draw(ctx));
  drawLift(ctx, scene, focus);
  if (night) {
    ctx.fillStyle = 'rgba(14,16,44,0.38)';
    ctx.fillRect(0, 0, ISO_W, ISO_H);
    drawNightGlow(ctx);
  }
}

/** Light oak for wood furniture and warm grey fabric for cubicles (the interior palette). */
const OAK = { W: '#e2c79d', V: '#c6a475', U: '#9c7b55', u: '#74593d' } as const;
const CHAIR = { L: '#8a8d94', l: '#5b5e66', J: '#45484f', j: '#34363c' } as const;
const WALNUT = { V: '#8a6a4c', U: '#6b4f3a', u: '#4f3a2b' } as const;
/** Furniture recoloured into the interior palette: light oak wood, a walnut boss desk. */
const TINT: Partial<Record<FurnitureKind, Readonly<Record<string, string>>>> = {
  desk: OAK,
  table: OAK,
  canteenTable: OAK,
  bench: OAK,
  shelf: OAK,
  reception: OAK,
  coffee: OAK,
  bossDesk: WALNUT,
};
const CUBICLE = { F: '#d8d2c7', f: '#c9c2b6', v: '#b3ab9e', M: '#e2c79d', m: '#c6a475', N: '#9c7b55' } as const;
