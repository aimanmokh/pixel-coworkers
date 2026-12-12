import { BUILD_LIGHT, FILE_WALL, FLOOR_WALLS, insideFloor, WHITEBOARD } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { COLS, ROWS, WALL_ROWS, type Rect, type WallTile } from '../core/office';
import type { TodoItem } from '../core/types';
import { drawSprite, hasSprite } from './atlas';
import { diamond, isoPoint, poly, WALL_H, type Item } from './iso-proj';
import type { WorldState } from './world';
import { shownPlan, shownVersion } from './shown-plan';
import { runItem, runsOf, THICK, type Run, type WallCell } from './iso-walls';
import { facadeCells, isBayWindow } from './iso-facade';
import { boardLines, drawBoardText } from './whiteboard';
import { railFrame } from './iso-terrace';
import { isLunch } from './canteen-life';

/**
 * The office floor's own shell: floor finishes, the back and left walls with
 * what hangs on them, the cut-away sills facing the camera and the glass lift
 * on the right facade.
 */

const EDGE_X = COLS - 1;
const FRONT_Y = ROWS - 1;

const within = (x: number, y: number, r: Rect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The floor whose shell is drawn (the live office, or the editor's draft). */
const plan = (): FloorPlan => shownPlan();

const inRoom = (x: number, y: number, room: FloorPlan['rooms'][number]): boolean => within(x, y, room.rect) || (room.more ?? []).some((m) => within(x, y, m));
const roomAt = (x: number, y: number): FloorPlan['rooms'][number] | undefined => plan().rooms.find((z) => inRoom(x, y, z));
/** Inside the storey being drawn. */
const inside = (x: number, y: number): boolean => insideFloor(x, y);
const outdoorAt = (x: number, y: number): boolean => roomAt(x, y)?.outdoor === true;

function floorAt(x: number, y: number): { sprite: string; colour: string } {
  const room = roomAt(x, y);
  if (room?.outdoor) return { sprite: 'iso-floor-deck', colour: '#b98a5e' };
  return room ? { sprite: room.floor, colour: room.colour } : { sprite: 'iso-floor-oak', colour: '#c6a475' };
}

export function drawFloor(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y)) continue;
      const [tx, ty] = isoPoint(x, y);
      const { sprite, colour } = floorAt(x, y);
      if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: (x * 7 + y * 3) % 5 === 0 ? 1 : 0 })) continue;
      diamond(ctx, tx, ty, colour);
    }
  }
}

/** Interior walls and glass as joined runs (doorways break them and get jambs). */
export function interiorRuns(): Run[] {
  const walls = FLOOR_WALLS[0]!;
  const cells = walls.filter((w) => !w.door).map((w) => ({ x: w.x, y: w.y, axis: w.axis, kind: w.kind, paint: paintFor(w) }));
  const all = new Set(walls.map((w) => `${w.x},${w.y}`));
  const doors = new Set(walls.filter((w) => w.door).map((w) => `${w.x},${w.y}`));
  return runsOf(cells, 0.5 - THICK / 2, all, doors);
}

/** Doorway tiles of the interior walls, with the direction of their wall. */
export function doorTiles(): readonly { x: number; y: number; axis: 'x' | 'y' }[] {
  return FLOOR_WALLS[0]!.filter((w) => w.door);
}

export function interiorWallItems(people: readonly (readonly [number, number])[]): Item[] {
  return interiorRuns().map((r) => runItem(r, shownVersion(), people));
}

const ROOM_PAINT: Readonly<Record<string, string>> = {
  Engineering: '#e4e7de',
  Boss: '#e9dfd0',
  Library: '#d5dccf',
  Lobby: '#ede7dc',
  Landing: '#ede7dc',
  Hall: '#ede7dc',
  'Lift lobby': '#ede7dc',
  'Print room': '#dfe2e1',
  'Server room': '#dfe2e1',
  'Mail room': '#dfe2e1',
  'Print & Ship': '#dfe2e1',
  'Security & IT': '#dfe2e1',
  Huddle: '#e3d8c6',
  Boardroom: '#dcd9cf',
  'Brainstorm hall': '#dcd9cf',
  Studio: '#e9dfd0',
  Archive: '#d5dccf',
  Lounge: '#e4e7de',
  Canteen: '#efe3cc',
  /** The terrace side of a wall is outside: the warmer, darker render of the facade, not interior paint. */
  Terrace: '#dccdb3',
  Pantry: '#efe3cc',
  'Café': '#efe3cc',
  'Coat check': '#e9dfd0',
};

/** The paint on a wall's camera-facing side: the room in front of it (higher x or y). */
function paintFor(w: WallTile): string {
  const [fx, fy] = w.axis === 'x' ? [w.x, w.y + 1] : [w.x + 1, w.y];
  const room = roomAt(fx, fy);
  return (room && ROOM_PAINT[room.name]) ?? '#efe7da';
}




/** Low walls on back edges that are not the building's backmost line (notches in the footprint). */
export function outerLowRuns(): Run[] {
  return runsOf(outerLowCells(), -THICK);
}

function outerLowCells(): WallCell[] {
  const low: WallCell[] = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y) || outdoorAt(x, y)) continue;
      if (!inside(x, y - 1) && y !== WALL_ROWS) low.push({ x, y, axis: 'x', kind: 'wall', paint: ROOM_PAINT[roomAt(x, y)?.name ?? ''] ?? '#efe6d6' });
      if (!inside(x - 1, y) && x !== 1) low.push({ x, y, axis: 'y', kind: 'wall', paint: ROOM_PAINT[roomAt(x, y)?.name ?? ''] ?? '#efe6d6' });
    }
  }
  return low;
}

/** Tall pieces that stand against a wall leave the bay behind them solid (a reason, not a gap in the rhythm). */
const TALL = new Set(['cabinet', 'lockers', 'bookcase', 'shelf', 'fridge', 'vending', 'archiveRow', 'materialShelf', 'coolingCabinet', 'rack']);
const tallAgainstWall = (x: number, y: number): boolean =>
  plan().furniture.some((f) => TALL.has(f.kind) && x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h);

const isWindow = (x: number): boolean => plan().windows.some((w) => x >= w.x && x < w.x + w.w);

/** Back walls follow the footprint's back edges (facing -y and -x); terraces get railings instead. */
export function outerWallItems(night: boolean, people: readonly (readonly [number, number])[], snow = false): Item[] {
  const items: Item[] = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y)) continue;
      for (const axis of ['x', 'y'] as const) {
        const open = axis === 'x' ? !inside(x, y - 1) : !inside(x - 1, y);
        if (!open) continue;
        const backmost = axis === 'x' ? y === WALL_ROWS : x === 1;
        if (backmost || outdoorAt(x, y)) items.push(edgeItem(x, y, axis, night, people, snow));
      }
    }
  }
  return [...items, ...[...outerLowRuns(), ...facadeRuns()].map((r) => runItem(r, shownVersion(), people))];
}

/** The cut-away front and right walls: window bays on the bay grid, the lobby's glazed shop front. */
export function facadeRuns(): Run[] {
  const door = plan().entrance;
  const doorTiles = door ? [door, { x: door.x + 1, y: door.y }] : [];
  const cells = facadeCells(
    {
      inside,
      outdoor: outdoorAt,
      storefront: (x, y) => roomAt(x, y)?.name === 'Lobby' && !inside(x, y + 1),
      doors: doorTiles,
      paint: (x, y) => ROOM_PAINT[roomAt(x, y)?.name ?? ''] ?? '#efe6d6',
    },
    COLS,
    ROWS,
  );
  const doors = new Set(doorTiles.map((d) => `${d.x},${d.y}`));
  const all = new Set([...cells.map((c) => `${c.x},${c.y}`), ...doors]);
  return [...runsOf(cells.filter((c) => c.axis === 'x'), 1 - THICK, all, doors), ...runsOf(cells.filter((c) => c.axis === 'y'), 1 - THICK, all, doors)];
}

function edgeItem(x: number, y: number, axis: 'x' | 'y', night: boolean, people: readonly (readonly [number, number])[], snow: boolean): Item {
  const outdoor = outdoorAt(x, y);
  const near = people.some(([px, py]) => (axis === 'x' ? Math.abs(px - x - 0.5) < 2 && py > y - 0.2 && py < y + 2.4 : Math.abs(py - y - 0.5) < 2 && px > x - 0.2 && px < x + 2.4));
  const backmost = axis === 'x' ? y === WALL_ROWS : x === 1;
  const alpha = near && !backmost && !outdoor ? 0.35 : 1;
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
      const windowed = axis === 'x' ? (y === WALL_ROWS ? isWindow(x) : isBayWindow(x)) : isBayWindow(y - 1) && !tallAgainstWall(x, y);
      const sprite = axis === 'x' ? (windowed ? 'iso-window-x' : 'iso-wall-x') : windowed && hasSprite('iso-window-y') ? 'iso-window-y' : 'iso-wall-y';
      ctx.save();
      ctx.globalAlpha = alpha;
      if (!(hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: night ? 1 : 0 }))) {
        const a = isoPoint(x, y);
        const b = axis === 'x' ? isoPoint(x + 1, y) : isoPoint(x, y + 1);
        poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], axis === 'x' ? '#efe6d6' : '#ddd0bb');
      }
      ctx.restore();
    },
  };
}

const SLAB_H = 10;

/** The floor's thick edge along the footprint's front edges (facing +y and +x), Habbo-style. */
export function drawSlabs(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X + 1; x++) {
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

/** A point on the back wall's face: `tx` along the wall, `h` px above the floor. */
function onBackWall(tx: number, h: number): [number, number] {
  const [x, y] = isoPoint(tx, WALL_ROWS);
  return [Math.round(x), Math.round(y - h)];
}

/** Whiteboard on the back wall, about 1.6 m tall, with the lead's plan written on it in the pixel font. */
const BOARD_LOW = 8;
const BOARD_HIGH = 50;
const BOARD_LINE = 9;

function drawWhiteboard(ctx: CanvasRenderingContext2D, todos: readonly TodoItem[]): void {
  const x0 = WHITEBOARD.x + 0.15;
  const x1 = WHITEBOARD.x + WHITEBOARD.w - 0.15;
  poly(ctx, [onBackWall(x0, BOARD_LOW), onBackWall(x1, BOARD_LOW), onBackWall(x1, BOARD_HIGH), onBackWall(x0, BOARD_HIGH)], '#5b5560');
  poly(ctx, [onBackWall(x0 + 0.1, BOARD_LOW + 2), onBackWall(x1 - 0.1, BOARD_LOW + 2), onBackWall(x1 - 0.1, BOARD_HIGH - 2), onBackWall(x0 + 0.1, BOARD_HIGH - 2)], '#f4f1e8', false);
  const widthPx = (x1 - x0) * 16 - 10;
  const lines = boardLines(todos, Math.max(4, Math.floor((widthPx - 4) / 6)), 3);
  const [ox, oy] = onBackWall(x0 + 0.3, BOARD_HIGH - 4);
  drawBoardText(ctx, lines, ox, oy, BOARD_LINE);
}

/** Status board frames: 0 idle, 1 running, 2 pass, 3 fail; 4 and 5 are running/fail with the lamp off (blink). */
function boardFrame(build: WorldState['build'], t: number): number {
  const off = Math.floor(t / 500) % 2 === 1;
  if (build === 'running') return off ? 4 : 1;
  if (build === 'fail') return off ? 5 : 3;
  return build === 'pass' ? 2 : 0;
}

const hashOf = (n: number): number => (Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0) % 1000;

function hang(ctx: CanvasRenderingContext2D, name: string, tx: number, h: number, frame = 0): void {
  if (!hasSprite(name)) return;
  const [x, y] = onBackWall(tx, h);
  drawSprite(ctx, name, x, y, { frame });
}

/** Things on the back wall: whiteboard, build light, file wall, clock, pictures, meeting-room TV. */
export function drawWallDecor(ctx: CanvasRenderingContext2D, w: WorldState): void {
  drawWhiteboard(ctx, w.boardTodos);
  hang(ctx, 'iso-status-board', BUILD_LIGHT.x + BUILD_LIGHT.w / 2, 13, boardFrame(w.build, w.t));
  hang(ctx, 'iso-file-wall', FILE_WALL.x + FILE_WALL.w / 2, 8, w.files.length > 4 ? 1 : 0);
  for (const spot of wallArtSpots()) hang(ctx, spot.name, spot.x, spot.h, spot.frame);
  for (const counter of plan().furniture.filter((f) => f.kind === 'coffee' && f.rect.y === WALL_ROWS)) {
    hang(ctx, 'iso-menu-board', counter.rect.x + (counter.rect.w - 2) / 2, MENU_H, isLunch(w.hour) ? 1 : 0);
  }
}

/** The canteen's chalk menu hangs over the coffee counter, clear of the jars on its wall shelf (1.75 m) and under the wall top. */
const MENU_H = 41;

/** Pieces that stand against the back wall tall enough to hide anything hung low behind them. */
const HIDES_WALL = new Set([...TALL, 'coffee']);
const hiddenBehind = (x: number): boolean =>
  plan().furniture.some((f) => HIDES_WALL.has(f.kind) && f.rect.y === WALL_ROWS && x + 1 > f.rect.x && x < f.rect.x + f.rect.w);

/** The clock hangs on the wall face at about 0.6 of the wall's height, never up on the cap. */
const CLOCK_H = Math.round(WALL_H * 0.6) - 4;

/** Posters, pictures and a clock along free stretches of the back wall (not over windows or the whiteboard). */
function wallArtSpots(): { name: string; x: number; h: number; frame: number }[] {
  const busy = (x: number): boolean =>
    isWindow(x) || isWindow(x + 1) || hiddenBehind(x) || (x >= WHITEBOARD.x - 1 && x <= FILE_WALL.x + FILE_WALL.w) || !inside(Math.floor(x), WALL_ROWS) || outdoorAt(Math.floor(x), WALL_ROWS) || outdoorAt(Math.floor(x) + 1, WALL_ROWS);
  const spots: { name: string; x: number; h: number; frame: number }[] = [];
  let clock = false;
  for (let x = 3; x < EDGE_X - 2; x += 5) {
    if (busy(x)) continue;
    const h = hashOf(x);
    if (!clock) {
      spots.push({ name: 'iso-wall-clock', x: x + 0.5, h: CLOCK_H, frame: new Date().getHours() % 12 });
      clock = true;
    } else if (h % 2 === 0) spots.push({ name: 'iso-poster', x: x + 0.5, h: 12, frame: h % 4 });
    else spots.push({ name: 'iso-wall-frame', x: x + 0.5, h: 18, frame: h % 4 });
  }
  return spots;
}

/** The cut-away walls facing the camera: a low sill along the front and the right side. */
/** Front railings on terraces, and the revolving door in the ground floor's front edge. */
export function sillItems(snow = false): Item[] {
  const items: Item[] = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y) || !outdoorAt(x, y)) continue;
      if (!inside(x, y + 1)) items.push(railAt('x', x, y, railFrame(frontRail(x - 1, y), frontRail(x + 1, y)), snow));
      if (!inside(x + 1, y)) items.push(railAt('y', x, y, railFrame(sideRail(x, y - 1), sideRail(x, y + 1)), snow));
    }
  }
  const door = plan().entrance;
  if (door) {
    items.push({
      depth: door.x + door.y + 1.05,
      draw: (ctx) => {
        if (hasSprite('iso-revolving-door')) drawSprite(ctx, 'iso-revolving-door', ...isoPoint(door.x, door.y + 1), { frame: Math.floor(Date.now() / 400) % 3 });
      },
    });
  }
  return items;
}

/** Terrace railings, by edge: along the back (y = WALL_ROWS side), the front (+y) and the right (+x). */
const backRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x, y - 1);
const frontRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x, y + 1);
const sideRail = (x: number, y: number): boolean => inside(x, y) && outdoorAt(x, y) && !inside(x + 1, y);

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
