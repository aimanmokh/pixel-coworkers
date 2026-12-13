import { FLOOR_WALLS, FRAME, insideFloor, PLANNING, WORLD_WINDOWS } from '../core/building';
import type { RoomType } from '../core/layout-doc/types';
import { typeOfRoom } from '../core/room-types';
import { planningStretch, type PlanningWall } from '../core/planning-wall';
import type { FloorPlan } from '../core/floorplan';
import { WALL_ROWS, type Rect, type WallTile } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { diamond, isoPoint, poly, WALL_H, type Item } from './iso-proj';
import type { WorldState } from './world';
import { shownPlan, shownVersion } from './shown-plan';
import { paneTintItem, runItem, runsOf, stickyNotesItem, THICK, type Run, type RunLook, type WallCell } from './iso-walls';
import { briefsPinned } from './room-life';
import { memoByPlan, memoByPlanAt } from './plan-memo';
import { closeAtFacade, facadeCells, facadeRunsOf, isBayWindow, spillCells } from './iso-facade';
import { artColumns, artHidden } from './wall-art';
import { quietPlaqueFrame, quietPlaqueSpot } from './iso-backrooms';
import { wallTileFloors } from '../core/floor-halves';
import { drawPlanningWall } from './planning-wall-draw';
import { BACK_FACE, clockFrame, hangSprite, LEFT_FACE, type WallFace } from './wall-face';
import { gateItem, railFrame } from './iso-terrace';
import { isLunch } from './canteen-life';
import { withRunSnow } from './wall-snow';
import { weatherNow, wetness } from './weather';
import { deckWeatherLook, drawDeckWeather } from './ground-weather';
import { drawSnowCap } from './sprite-fx';
import { cornerPiers, junctionPier, pierItem, PIER_PAINT, trimToPiers, withPiers, type Pier, type PierPaint } from './iso-pier';

/**
 * The office floor's own shell: floor finishes, the back and left walls with
 * what hangs on them, the cut-away sills facing the camera and the glass lift
 * on the right facade.
 */


const within = (x: number, y: number, r: Rect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The floor whose shell is drawn (the live office, or the editor's draft). */
const plan = (): FloorPlan => shownPlan();

const inRoom = (x: number, y: number, room: FloorPlan['rooms'][number]): boolean => within(x, y, room.rect) || (room.more ?? []).some((m) => within(x, y, m));
const roomAt = memoByPlanAt((x: number, y: number): FloorPlan['rooms'][number] | undefined => plan().rooms.find((z) => inRoom(x, y, z)));
/** Inside the storey being drawn. */
const inside = (x: number, y: number): boolean => insideFloor(x, y);
const outdoorAt = (x: number, y: number): boolean => roomAt(x, y)?.outdoor === true;

interface Finish {
  readonly sprite: string;
  readonly colour: string;
}
const DEFAULT_FINISH: Finish = { sprite: 'iso-floor-oak', colour: '#c6a475' };

function finishOf(room: FloorPlan['rooms'][number] | undefined): Finish {
  if (room?.outdoor) return { sprite: 'iso-floor-deck', colour: '#b98a5e' };
  return room ? { sprite: room.floor, colour: room.colour } : DEFAULT_FINISH;
}

const floorAt = (x: number, y: number): Finish => finishOf(roomAt(x, y));

export function drawFloor(ctx: CanvasRenderingContext2D): void {
  const walls = new Map((FLOOR_WALLS[0] ?? []).map((w) => [`${w.x},${w.y}`, w] as const));
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) {
    for (let x = 1; x < (FRAME.cols - 1); x++) {
      if (!inside(x, y)) continue;
      const wall = roomAt(x, y) ? undefined : walls.get(`${x},${y}`);
      if (wall) drawWallTileFloor(ctx, x, y, wall.axis);
      else paintTile(ctx, x, y, floorAt(x, y));
    }
  }
  drawOpenAirWeather(ctx);
}

/** Snow or the wet on the open-air floors (the terrace deck), BACK-15. */
function drawOpenAirWeather(ctx: CanvasRenderingContext2D): void {
  const look = deckWeatherLook(weatherNow() === 'snow', wetness(new Date()));
  if (!look) return;
  const tiles: [number, number][] = [];
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) for (let x = 1; x < (FRAME.cols - 1); x++) if (inside(x, y) && outdoorAt(x, y)) tiles.push([x, y]);
  drawDeckWeather(ctx, tiles, look);
}

function paintTile(ctx: CanvasRenderingContext2D, x: number, y: number, { sprite, colour }: Finish): void {
  const [tx, ty] = isoPoint(x, y);
  if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: (x * 7 + y * 3) % 5 === 0 ? 1 : 0 })) return;
  diamond(ctx, tx, ty, colour);
}

/**
 * The tile under an interior wall: each side of the wall in its own room's floor (no strip of oak
 * between carpet and vinyl). The tile is painted whole in the first quarter's floor, then any
 * quarter with another floor is clipped over it, so like floors never get a seam.
 */
function drawWallTileFloor(ctx: CanvasRenderingContext2D, x: number, y: number, axis: 'x' | 'y'): void {
  const quarters = wallTileFloors(x, y, axis, roomAt).map((q) => ({ ...q, finish: finishOf(q.room) }));
  const base = quarters[0]!.finish;
  paintTile(ctx, x, y, base);
  for (const q of quarters) {
    if (q.finish.sprite === base.sprite && q.finish.colour === base.colour) continue;
    const [x0, y0] = [x + q.qx / 2, y + q.qy / 2];
    const corners = [isoPoint(x0, y0), isoPoint(x0 + 0.5, y0), isoPoint(x0 + 0.5, y0 + 0.5), isoPoint(x0, y0 + 0.5)];
    ctx.save();
    ctx.beginPath();
    corners.forEach(([cx, cy], i) => (i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy)));
    ctx.closePath();
    ctx.clip();
    paintTile(ctx, x, y, q.finish);
    ctx.restore();
  }
}

/** Interior walls and glass as joined runs (doorways break them and get jambs). */
export const interiorRuns = memoByPlan((): Run[] => {
  const walls = FLOOR_WALLS[0]!;
  const cells = walls.filter((w) => !w.door).map((w) => ({ x: w.x, y: w.y, axis: w.axis, kind: w.kind, paint: paintFor(w) }));
  const all = new Set(walls.map((w) => `${w.x},${w.y}`));
  const doors = new Set(walls.filter((w) => w.door).map((w) => `${w.x},${w.y}`));
  return runsOf(cells, 0.5 - THICK / 2, all, doors).map((r) => closeAtFacade(r, inside));
});

/** Doorway tiles of the interior walls, with the direction of their wall. */
export function doorTiles(): readonly { x: number; y: number; axis: 'x' | 'y' }[] {
  return FLOOR_WALLS[0]!.filter((w) => w.door);
}

export function interiorWallItems(people: readonly (readonly [number, number])[]): Item[] {
  const used = roomsInUse(people);
  return interiorRuns().flatMap((r) => {
    const item = runItem(r, shownVersion(), people, { night: false, glassLit: r.kind === 'frosted' && frontRoomInUse(r, used) });
    const notes = r.kind === 'frosted' ? briefsPinned() : 0;
    return notes > 0 ? [item, stickyNotesItem(r, notes)] : [item];
  });
}

/** Names of the rooms someone stands or sits in right now. */
export function roomsInUse(people: readonly (readonly [number, number])[]): Set<string> {
  const used = new Set<string>();
  for (const [px, py] of people) {
    const room = roomAt(Math.floor(px), Math.floor(py));
    if (room) used.add(room.name);
  }
  return used;
}

/** Whether the room on a partition's camera side (the room its glass belongs to) is in use. */
function frontRoomInUse(run: Run, used: ReadonlySet<string>): boolean {
  const [x0, y0] = run.box;
  const [fx, fy] = run.axis === 'x' ? [run.from, Math.floor(y0) + 1] : [Math.floor(x0) + 1, run.from];
  const room = roomAt(fx, fy);
  return room !== undefined && used.has(room.name);
}

/** The tile each facade run stands on, along the run. */
function facadeTiles(run: Run): { x: number; y: number }[] {
  const fixed = Math.round(run.axis === 'x' ? run.box[1] : run.box[0]) - 1;
  return run.paints.map((_, i) => (run.axis === 'x' ? { x: run.from + i, y: fixed } : { x: fixed, y: run.from + i }));
}

/**
 * Night look of a facade run: each window warm where its room is in use, and softly lit where the
 * room is empty but its ceiling lights are on (every indoor room keeps them on at night, iso-light
 * ceilingSpots), so the glass never reads dull over a lit floor (FRONT-08).
 */
function facadeLook(run: Run, night: boolean, used: ReadonlySet<string>): RunLook {
  if (!night) return { night };
  const rooms = facadeTiles(run).map((t) => roomAt(t.x, t.y));
  return { night, lit: rooms.map((r) => used.has(r?.name ?? '')), on: rooms.map(lightsOn) };
}

/** Whether a room's ceiling lights are on at night: every indoor room's are (iso-light ceilingSpots). */
const lightsOn = (room: FloorPlan['rooms'][number] | undefined): boolean => room !== undefined && room.outdoor !== true;

/** Every facade run's night look (for the tests: which windows glow). */
export function facadeNightLook(used: ReadonlySet<string>): { glazed: readonly boolean[]; lit: readonly boolean[]; on: readonly boolean[] }[] {
  return facadeRuns().map((r) => ({ r, l: facadeLook(r, true, used) })).map(({ r, l }) => ({ glazed: r.glazed ?? [], lit: l.lit ?? [], on: l.on ?? [] }));
}

/**
 * Wall paint by what the room is for (room-types), so a renamed room keeps its walls. The front
 * band's mail room and game lounge, corridors and other rooms take the plain default.
 */
const PAINT_BY_TYPE: Readonly<Partial<Record<RoomType, string>>> = {
  work: '#e4e7de',
  boss: '#e9dfd0',
  library: '#d5dccf',
  lobby: '#ede7dc',
  server: '#dfe2e1',
  meeting: '#dcd9cf',
  studio: '#e9dfd0',
  archive: '#d5dccf',
  canteen: '#efe3cc',
  /** The terrace side of a wall is outside: the warmer, darker render of the facade, not interior paint. */
  terrace: '#dccdb3',
};
const TERRACE_PAINT = PAINT_BY_TYPE.terrace!;

/** The paint of a room's walls, or undefined for the default. */
const roomPaint = (room: FloorPlan['rooms'][number] | undefined): string | undefined => (room ? PAINT_BY_TYPE[typeOfRoom(room)] : undefined);

/** The paint on a wall's camera-facing side: the room in front of it (higher x or y). */
function paintFor(w: WallTile): string {
  const [fx, fy] = w.axis === 'x' ? [w.x, w.y + 1] : [w.x + 1, w.y];
  const room = roomAt(fx, fy);
  return roomPaint(room) ?? '#efe7da';
}




/** Low walls on back edges that are not the building's backmost line (notches in the footprint). */
export const outerLowRuns = memoByPlan((): Run[] => runsOf(outerLowCells(), -THICK));

function outerLowCells(): WallCell[] {
  const low: WallCell[] = [];
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) {
    for (let x = 1; x < (FRAME.cols - 1); x++) {
      if (!inside(x, y) || outdoorAt(x, y)) continue;
      if (!inside(x, y - 1) && y !== WALL_ROWS) low.push({ x, y, axis: 'x', kind: 'wall', paint: roomPaint(roomAt(x, y)) ?? '#efe6d6' });
      if (!inside(x - 1, y) && x !== 1) low.push({ x, y, axis: 'y', kind: 'wall', paint: roomPaint(roomAt(x, y)) ?? '#efe6d6' });
    }
  }
  return low;
}

/** Tall pieces that stand against a wall leave the bay behind them solid (a reason, not a gap in the rhythm). */
const TALL = new Set(['cabinet', 'lockers', 'bookcase', 'shelf', 'fridge', 'vending', 'archiveRow', 'materialShelf', 'coolingCabinet', 'rack']);
const tallAgainstWall = (x: number, y: number): boolean =>
  plan().furniture.some((f) => TALL.has(f.kind) && x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h);

const isWindow = (x: number): boolean => plan().windows.some((w) => x >= w.x && x < w.x + w.w);

/** The layout document's own windows in the tall left wall (world west side, column 1); none for a plain plan. */
const docLeftWindows = (): readonly { y: number; len: number }[] => WORLD_WINDOWS.filter((w) => w.side === 'west' && w.x === 1);

/** A pane is clear of tall furniture and the planning wall. */
const paneClear = (x: number, y: number): boolean => inside(x, y) && !tallAgainstWall(x, y) && !underPlanning('left', y, 0);

/** One pane of a left-wall bay: on the bay grid, inside, and not walled off by tall furniture or the planning wall. */
const leftPane = (x: number, y: number): boolean => isBayWindow(y - 1) && paneClear(x, y);

/**
 * A window in the tall left wall at (x, y). A layout document that puts windows on that wall gets
 * exactly those (each pane clear of tall furniture); otherwise the wall has its bays: both panes of
 * a bay open, in one room (never a lone pane at a corner or by a bookcase).
 */
export const leftWindowAt = memoByPlanAt((x: number, y: number): boolean => {
  const own = docLeftWindows();
  if (own.length > 0) return own.some((w) => y >= w.y && y < w.y + w.len) && paneClear(x, y);
  const partner = isBayWindow(y - 2) ? y - 1 : y + 1;
  return leftPane(x, y) && leftPane(x, partner) && roomAt(x, y) === roomAt(x, partner);
});

/** Back walls follow the footprint's back edges (facing -y and -x); terraces get railings instead. */
export function outerWallItems(night: boolean, people: readonly (readonly [number, number])[], alerts: readonly (readonly [number, number])[] = [], t = 0, snow = false): Item[] {
  const items = outerEdges().map(([x, y, axis]) => edgeItem(x, y, axis, night, snow));
  const used = roomsInUse(people);
  const piers = shellPiers();
  return [
    ...items,
    ...outerLowRuns().map((r) => withRunSnow(runItem(r, shownVersion(), people), r, snow)),
    ...facadeRuns().map((r) => withPiers(withRunSnow(runItem(r, shownVersion(), people, facadeLook(r, night, used)), r, snow), runPiers(r, piers), pierPaint, snow)),
    ...piers.filter((p) => p.side === 'back' && inside(Math.ceil(p.box[2]), WALL_ROWS)).map((p) => pierItem(p, pierPaint(p), snow)),
    ...beaconItems(alerts, t),
  ];
}

/** The back-wall edges that get a wall or railing, as [x, y, axis] (a property of the plan, not of the frame). */
const outerEdges = memoByPlan((): [number, number, 'x' | 'y'][] => {
  const edges: [number, number, 'x' | 'y'][] = [];
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) {
    for (let x = 1; x < (FRAME.cols - 1); x++) {
      if (!inside(x, y)) continue;
      for (const axis of ['x', 'y'] as const) {
        const open = axis === 'x' ? !inside(x, y - 1) : !inside(x - 1, y);
        if (!open) continue;
        const backmost = axis === 'x' ? y === WALL_ROWS : x === 1;
        if (backmost || outdoorAt(x, y)) edges.push([x, y, axis]);
      }
    }
  }
  return edges;
});

/** Piers where a tall wall ends over a low edge, and where an interior wall meets the front facade (FRONT-02, FRONT-09). */
const shellPiers = memoByPlan((): Pier[] => {
  const corners = cornerPiers({ inside, outdoor: outdoorAt, backRow: WALL_ROWS, cols: FRAME.cols, rows: FRAME.rows });
  const junctions = (FLOOR_WALLS[0] ?? []).filter((w) => !w.door && w.axis === 'y' && inside(w.x, w.y) && !inside(w.x, w.y + 1)).map((w) => junctionPier(w.x + 0.5, w.y));
  return [...corners, ...junctions];
});

/** The piers a facade run carries: a corner pier it starts or ends at, a junction pier on one of its own tiles. */
function runPiers(run: Run, piers: readonly Pier[]): Pier[] {
  const [x0, y0, x1, y1] = run.box;
  const touches = (p: Pier): boolean => p.box[0] < x1 + 0.05 && x0 - 0.05 < p.box[2] && p.box[1] < y1 + 0.05 && y0 - 0.05 < p.box[3];
  const own = (p: Pier): boolean => run.axis === 'x' && Math.floor(p.box[0] + 0.25) >= run.from && Math.floor(p.box[0] + 0.25) < run.from + run.paints.length;
  return piers.filter((p) => touches(p) && (p.side !== 'junction' || own(p)));
}

/** A pier in the paint of the room behind it (the terrace's warmer render outdoors). */
function pierPaint(p: Pier): PierPaint {
  const tx = Math.floor(p.side === 'back' ? p.box[2] - 0.5 : p.box[0] + 0.3);
  const ty = Math.floor(p.side === 'back' ? p.box[1] + 0.2 : p.box[3] - 0.5);
  const face = p.side === 'back' && outdoorAt(tx + 1, ty) ? TERRACE_PAINT : roomPaint(roomAt(tx, ty)) ?? PIER_PAINT.face;
  return { ...PIER_PAINT, face };
}

/** Amber pulse steps for the "needs you" beacon: three flat steps, not a smooth fade. */
const BEACON_STEPS = [0.18, 0.34, 0.5, 0.34] as const;

/** The facade windows of a room where someone needs you pulse amber, so the call shows from the street. */
function beaconItems(alerts: readonly (readonly [number, number])[], t: number): Item[] {
  if (alerts.length === 0) return [];
  const rooms = roomsInUse(alerts);
  const alpha = BEACON_STEPS[Math.floor(t / 250) % BEACON_STEPS.length]!;
  return facadeRuns()
    .map((r) => ({ r, tiles: facadeTiles(r).map((q) => rooms.has(roomAt(q.x, q.y)?.name ?? '')) }))
    .filter(({ r, tiles }) => tiles.some((on, i) => on && r.glazed?.[i]))
    .map(({ r, tiles }) => paneTintItem(r, tiles, '#ffb43c', alpha));
}

/**
 * Facade tiles that let light out at night (window bays, the shop front, the open street door),
 * each lit if its room is in use. The shop front and door always are: the lobby keeps the lights on for the street.
 */
export function facadeSpill(used: ReadonlySet<string>): { x: number; y: number; axis: 'x' | 'y'; lit: boolean; on: boolean }[] {
  const { cells, doors: all } = facadeLayout();
  const doors = all.filter((d) => !inside(d.x, d.y + 1));
  const front = new Set([...cells.filter((c) => c.kind !== 'wall'), ...doors].map((c) => `${c.x},${c.y}`));
  return spillCells(cells, doors).map((c) => ({ ...c, lit: front.has(`${c.x},${c.y}`) || used.has(roomAt(c.x, c.y)?.name ?? ''), on: lightsOn(roomAt(c.x, c.y)) }));
}

/** The cut-away front and right walls: window bays on the bay grid, the lobby's glazed shop front. */
export const facadeRuns = memoByPlan((): Run[] => {
  const { cells, doors } = facadeLayout();
  const piers = shellPiers();
  return facadeRunsOf(cells, doors, inside).map((r) => trimToPiers(r, piers));
});

const facadeLayout = memoByPlan((): { cells: WallCell[]; doors: { x: number; y: number }[] } => {
  const door = plan().entrance;
  // The street door, and any door the plan cuts in the side facade (to the garden, SITE-09).
  const sideDoors = plan().doorways.filter((d) => inside(d.x, d.y) && !inside(d.x + 1, d.y) && inside(d.x, d.y + 1));
  const doorTiles = [...(door ? [door, { x: door.x + 1, y: door.y }] : []), ...sideDoors];
  const solid = FLOOR_WALLS[0]!.filter((w) => !w.door);
  const junctions = new Set(solid.filter((w) => w.axis === 'x').map((w) => `${w.x},${w.y}`));
  const frontJunctions = new Set(solid.filter((w) => w.axis === 'y').map((w) => `${w.x},${w.y}`));
  const cells = facadeCells(
    {
      inside,
      outdoor: outdoorAt,
      storefront: (x, y) => roomAt(x, y) !== undefined && typeOfRoom(roomAt(x, y)!) === 'lobby' && !inside(x, y + 1),
      doors: doorTiles,
      paint: (x, y) => roomPaint(roomAt(x, y)) ?? '#efe6d6',
      junction: (x, y) => junctions.has(`${x},${y}`),
      frontJunction: (x, y) => frontJunctions.has(`${x},${y}`),
    },
    FRAME.cols,
    FRAME.rows,
  );
  return { cells, doors: doorTiles };
});

/** A back wall tile (backmost edge) or a terrace railing: always drawn solid, nobody stands behind them. */
function edgeItem(x: number, y: number, axis: 'x' | 'y', night: boolean, snow: boolean): Item {
  const outdoor = outdoorAt(x, y);
  const box = axis === 'x' ? ([x, y - 0.1, x + 1, y] as const) : ([x - 0.1, y, x, y + 1] as const);
  return {
    depth: x + y - 0.6,
    box,
    draw: (ctx) => {
      const [tx, ty] = isoPoint(x, y);
      if (outdoor) {
        const rail = `iso-rail-${axis}`;
        if (hasSprite(rail)) drawSprite(ctx, rail, tx, ty, { frame: railFrame(backRail(x - 1, y), backRail(x + 1, y)) });
        if (snow) drawRailSnow(ctx, axis, x, y);
        return;
      }
      const windowed = axis === 'x' ? (y === WALL_ROWS ? isWindow(x) : isBayWindow(x)) : leftWindowAt(x, y);
      const sprite = axis === 'x' ? (windowed ? 'iso-window-x' : 'iso-wall-x') : windowed && hasSprite('iso-window-y') ? 'iso-window-y' : 'iso-wall-y';
      const drawn = hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: night ? 1 : 0 });
      if (drawn && snow) drawSnowCap(ctx, sprite, tx, ty, night ? 1 : 0);
      if (!drawn) {
        const a = isoPoint(x, y);
        const b = axis === 'x' ? isoPoint(x + 1, y) : isoPoint(x, y + 1);
        poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], axis === 'x' ? '#efe6d6' : '#ddd0bb');
      }
    },
  };
}

const SLAB_H = 10;

/** The floor's thick edge along the footprint's front edges (facing +y and +x), Habbo-style. */
export function drawSlabs(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) {
    for (let x = 1; x < (FRAME.cols - 1) + 1; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y + 1)) slab(ctx, x, y, 'x', !inside(x - 1, y) || inside(x - 1, y + 1));
      if (!inside(x + 1, y)) slab(ctx, x, y, 'y', !inside(x, y - 1) || inside(x + 1, y - 1));
    }
  }
}

/** The slab under floor tile (x, y)'s front edge; `end` closes the run at an outer corner. */
function slab(ctx: CanvasRenderingContext2D, x: number, y: number, axis: 'x' | 'y', end: boolean): void {
  const sprite = `iso-slab-${axis}`;
  const [tx, ty] = isoPoint(x, y);
  if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: end ? 1 : 0 })) return;
  const a = axis === 'x' ? isoPoint(x, y + 1) : isoPoint(x + 1, y);
  const b = axis === 'x' ? isoPoint(x + 1, y + 1) : isoPoint(x + 1, y + 1);
  poly(ctx, [a, b, [b[0], b[1] + SLAB_H], [a[0], a[1] + SLAB_H]], axis === 'x' ? '#bfb09a' : '#8f8170');
  poly(ctx, [a, b, [b[0], b[1] + 2], [a[0], a[1] + 2]], '#efe6d6', false);
}

const hashOf = (n: number): number => (Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0) % 1000;

function hang(ctx: CanvasRenderingContext2D, name: string, tx: number, h: number, frame = 0): void {
  hangSprite(ctx, BACK_FACE, name, tx, h, { frame });
}

/** The planning wall when it hangs on this side. */
const planningOn = (side: 'back' | 'left'): PlanningWall | null => (PLANNING?.side === side ? PLANNING : null);

/** Things on the back wall: the planning wall (when it hangs there), clock, pictures, the quiet plaque, the menu. */
export function drawWallDecor(ctx: CanvasRenderingContext2D, w: WorldState): void {
  const wall = planningOn('back');
  if (wall) drawPlanningWall(ctx, wall, w);
  const plaque = quietPlaqueSpot(plan());
  if (plaque?.side === 'back') hang(ctx, 'iso-quiet-plaque', plaque.t, PLAQUE_H, quietPlaqueFrame(w));
  for (const spot of wallArtSpots(w.hour)) hang(ctx, spot.name, spot.x, spot.h, spot.frame);
  for (const counter of plan().furniture.filter((f) => f.kind === 'coffee' && f.rect.y === WALL_ROWS)) {
    hang(ctx, 'iso-menu-board', counter.rect.x + (counter.rect.w - 2) / 2, MENU_H, isLunch(w.hour) ? 1 : 0);
  }
}

/** Things on the tall left wall: the planning wall (when it hangs there), a clock and pictures. */
export function drawLeftWallDecor(ctx: CanvasRenderingContext2D, w: WorldState): void {
  const wall = planningOn('left');
  if (wall) drawPlanningWall(ctx, wall, w);
  const plaque = quietPlaqueSpot(plan());
  if (plaque?.side === 'left') hangSprite(ctx, LEFT_FACE, 'iso-quiet-plaque', plaque.t, PLAQUE_H, { frame: quietPlaqueFrame(w) });
  for (const spot of leftWallArtSpots(w.hour)) hangSprite(ctx, LEFT_FACE, spot.name, spot.y, spot.h, { frame: spot.frame });
}

/** The left wall's stretch that carries decor, as a sorting box on the wall's face (people and furniture stand in front of it). */
export function leftDecorBox(): readonly [number, number, number, number] {
  return [1, WALL_ROWS, 1, (FRAME.rows - 1)];
}

/** The library's quiet plaque hangs above the books, under the wall top. */
const PLAQUE_H = 40;

/** The canteen's chalk menu hangs over the coffee counter, a few px clear of the jars on its wall shelf (BACK-12) and under the wall top. */
const MENU_H = 44;

/** Pieces that stand against the back wall tall enough to hide anything hung low behind them. */
const HIDES_WALL = new Set([...TALL, 'coffee']);
const hiddenBehind = (x: number): boolean =>
  plan().furniture.some((f) => HIDES_WALL.has(f.kind) && f.rect.y === WALL_ROWS && x + 1 > f.rect.x && x < f.rect.x + f.rect.w);

/** The clock hangs on the wall face at about 0.6 of the wall's height, never up on the cap. */
const CLOCK_H = Math.round(WALL_H * 0.6) - 4;

export interface ArtSpot {
  readonly name: string;
  /** Tile coordinate along the wall (x on the back wall, y on the left wall) of the piece's middle. */
  readonly x: number;
  readonly h: number;
  readonly frame: number;
}

/** Whether back-wall column x (or left-wall row y) is under the planning wall, give or take `margin` tiles. */
function underPlanning(side: 'back' | 'left', t: number, margin = 1): boolean {
  const wall = planningOn(side);
  if (!wall) return false;
  const s = planningStretch(wall);
  return t >= s.from - margin && t < s.from + s.len + margin;
}

/**
 * The clock first, then posters and pictures, 4 tiles apart. Where the planning wall hangs, its
 * clock hangs over the status screen (planning-wall-draw), so this wall gets none here.
 */
function artAlong(face: WallFace, hour: number, free: (t: number) => boolean, from: number, to: number): ArtSpot[] {
  const frame = clockFrame(face, hour);
  const spots: ArtSpot[] = [];
  let clock = planningOn(face.side) !== null;
  for (const t of artColumns(from, to, (t) => free(t) && !underPlanning(face.side, t), 4)) {
    const h = hashOf(t);
    if (!clock) {
      spots.push({ name: 'iso-wall-clock', x: t + 0.5, h: CLOCK_H, frame });
      clock = true;
    } else if (h % 2 === 0) spots.push({ name: 'iso-poster', x: t + 0.5, h: 12, frame: h % 4 });
    else spots.push({ name: 'iso-wall-frame', x: t + 0.5, h: 18, frame: h % 4 });
  }
  return spots;
}

/**
 * Posters, pictures and a clock along free, visible stretches of the back wall (not over windows,
 * the planning wall, interior walls or tall furniture). The clock hangs right after the pinboard,
 * where the team looks, if that tile is free, and shows `hour` (the office's hour, so ?hour= previews it too).
 */
export function wallArtSpots(hour: number): ArtSpot[] {
  const tall = (x: number): boolean => tallAgainstWall(Math.floor(x), WALL_ROWS) || tallAgainstWall(Math.floor(x) + 1, WALL_ROWS);
  const free = (x: number): boolean =>
    !nearWindowOrWallEnd(x) && !byArchiveRow(x) && inside(x, WALL_ROWS) && !!roomAt(x, WALL_ROWS) && !outdoorAt(x, WALL_ROWS) && !artHidden(plan().furniture, x, WALL_ROWS) && !tall(x) && !hiddenBehind(x);
  return artAlong(BACK_FACE, hour, free, 1, (FRAME.cols - 1));
}

/** Back-wall column x is a window, or a tile from one or from an interior wall meeting the back wall (BACK-11). */
function nearWindowOrWallEnd(x: number): boolean {
  const meets = (wx: number): boolean => plan().wallRuns.some((r) => r.axis === 'y' && r.y === WALL_ROWS && r.x === wx);
  return [x - 1, x, x + 1].some((t) => isWindow(t) || meets(t));
}

/** Back-wall column x is within a tile of a filing row: boxes stacked on it would hide the art (BACK-01). */
const byArchiveRow = (x: number): boolean =>
  plan().furniture.some((f) => f.kind === 'archiveRow' && f.rect.y === WALL_ROWS && x >= f.rect.x - 1 && x <= f.rect.x + f.rect.w);

/** Whether left-wall row y is by the library's quiet plaque. */
function nearLeftPlaque(y: number): boolean {
  const plaque = quietPlaqueSpot(plan());
  return plaque?.side === 'left' && Math.abs(y + 0.5 - plaque.t) < 2;
}

/** The same along the tall left wall, front to back as the wall reads on screen; `x` is the row (y) along the wall. */
export function leftWallArtSpots(hour: number): { name: string; y: number; h: number; frame: number }[] {
  const clear = (y: number): boolean =>
    inside(1, y) && !!roomAt(1, y) && !outdoorAt(1, y) && !nearLeftPlaque(y) && !leftWindowAt(1, y) && !artHidden(plan().furniture, y, 1, 'left') && !tallAgainstWall(1, y);
  const free = (y: number): boolean => clear(y) && !leftWindowAt(1, y + 1) && !leftWindowAt(1, y - 1);
  return artAlong(LEFT_FACE, hour, free, WALL_ROWS, (FRAME.rows - 1)).map(({ x, ...rest }) => ({ ...rest, y: x }));
}

/** Front railings on terraces (the revolving door is drawn by iso-lobby, in two layers round the people in it). */
const sillsDry = memoByPlan(() => sillList(false));
const sillsSnowy = memoByPlan(() => sillList(true));

export function sillItems(snow = false): Item[] {
  return snow ? sillsSnowy() : sillsDry();
}

function sillList(snow: boolean): Item[] {
  const items: Item[] = [];
  for (let y = WALL_ROWS; y < (FRAME.rows - 1); y++) {
    for (let x = 1; x < (FRAME.cols - 1); x++) {
      if (!inside(x, y) || !outdoorAt(x, y)) continue;
      if (!inside(x, y + 1)) items.push(railAt('x', x, y, railFrame(frontRail(x - 1, y), frontRail(x + 1, y)), snow));
      if (!inside(x + 1, y)) items.push(gateAt(x, y) ? gateItem(x, y) : railAt('y', x, y, railFrame(sideRail(x, y - 1), sideRail(x, y + 1)), snow));
    }
  }
  return items;
}

/** Terrace railings, by edge: along the back (y = WALL_ROWS side), the front (+y) and the right (+x). */
const backRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x, y - 1);
const frontRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x, y + 1);
const sideRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x + 1, y) && !gateAt(x, y);
/** A garden gate in the right-hand rail of tile (x, y) (SITE-09). */
const gateAt = (x: number, y: number): boolean => (plan().gates ?? []).some((g) => g.face === 'right' && g.x === x && g.y === y);

/** A front or right railing on tile (x, y)'s outer edge, sorted by a thin box along that edge (so props inside stay behind it). */
function railAt(axis: 'x' | 'y', x: number, y: number, frame: number, snow: boolean): Item {
  const [ex, ey] = axis === 'x' ? [x, y + 1] : [x + 1, y];
  const box = axis === 'x' ? ([x, y + 0.9, x + 1, y + 1] as const) : ([x + 0.9, y, x + 1, y + 1] as const);
  const draw = (ctx: CanvasRenderingContext2D): void => {
    if (!hasSprite(`iso-rail-${axis}`)) return;
    drawSprite(ctx, `iso-rail-${axis}`, ...isoPoint(ex, ey), { frame });
    if (snow) drawRailSnow(ctx, axis, ex, ey);
  };
  return { depth: x + y + 1.05, box, draw };
}

/** Height of a railing's handrail above the floor (px), where snow settles. */
const HANDRAIL_H = 15;
const SNOW = '#fbf6ee';

/** A line of settled snow along the handrail of the railing drawn at tile point (x, y). */
function drawRailSnow(ctx: CanvasRenderingContext2D, axis: 'x' | 'y', x: number, y: number): void {
  const a = isoPoint(x, y);
  const b = axis === 'x' ? isoPoint(x + 1, y) : isoPoint(x, y + 1);
  ctx.save();
  ctx.fillStyle = SNOW;
  const steps = Math.abs(b[0] - a[0]);
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    ctx.fillRect(Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t) - HANDRAIL_H, 1, 1);
  }
  ctx.restore();
}

/** Doorways between a room and an open-air one get an aluminium threshold strip along the wall line, so the door reads as a door. */
export function drawThresholds(g: CanvasRenderingContext2D): void {
  for (const d of doorTiles()) {
    const outside = d.axis === 'x' ? outdoorAt(d.x, d.y - 1) || outdoorAt(d.x, d.y + 1) : outdoorAt(d.x - 1, d.y) || outdoorAt(d.x + 1, d.y);
    if (!outside) continue;
    const [a0, a1] = [0.5 - THRESHOLD / 2, 0.5 + THRESHOLD / 2];
    const quad = (u0: number, u1: number): Array<[number, number]> =>
      d.axis === 'x'
        ? [isoPoint(d.x, d.y + u0), isoPoint(d.x + 1, d.y + u0), isoPoint(d.x + 1, d.y + u1), isoPoint(d.x, d.y + u1)]
        : [isoPoint(d.x + u0, d.y), isoPoint(d.x + u0, d.y + 1), isoPoint(d.x + u1, d.y + 1), isoPoint(d.x + u1, d.y)];
    poly(g, quad(a0, a1), '#b9c1ca', false);
    poly(g, quad(a1 - 0.03, a1), '#8e98a5', false);
  }
}

/** Width of a threshold strip across a doorway (tiles). */
const THRESHOLD = 0.16;
