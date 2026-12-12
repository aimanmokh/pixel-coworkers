import { FLOOR_WALLS, FLOORS } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { BUILD_LIGHT, FILE_WALL, LIFT_CAB, LIFT_DOORS, LIFT_SHAFT, RIGHT_WALL, ROWS, WALL_ROWS, WHITEBOARD, type Rect, type WallTile } from '../core/office';
import type { TodoItem } from '../core/types';
import { drawSprite, hasSprite } from './atlas';
import { diamond, isoPoint, poly, WALL_H, type Item } from './iso-proj';
import type { WorldState } from './world';

/**
 * The office floor's own shell: floor finishes, the back and left walls with
 * what hangs on them, the cut-away sills facing the camera and the glass lift
 * on the right facade.
 */

const EDGE_X = RIGHT_WALL + 1;
const FRONT_Y = ROWS - 1;

const within = (x: number, y: number, r: Rect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The storey whose shell is being drawn. */
let plan: FloorPlan = FLOORS[1]!;
let segments: readonly WallTile[] = FLOOR_WALLS[1]!;
let wallAt = new Map(segments.map((w) => [`${w.x},${w.y}`, w] as const));
export function setShellFloor(level: number): void {
  plan = FLOORS[level]!;
  segments = FLOOR_WALLS[level]!;
  wallAt = new Map(segments.map((w) => [`${w.x},${w.y}`, w] as const));
}

function floorAt(x: number, y: number): { sprite: string; colour: string } {
  const room = plan.rooms.find((z) => within(x, y, z.rect));
  return room ? { sprite: room.floor, colour: room.colour } : { sprite: 'iso-floor-oak', colour: '#c6a475' };
}

export function drawFloor(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      const [tx, ty] = isoPoint(x, y);
      const { sprite, colour } = floorAt(x, y);
      if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: (x * 7 + y * 3) % 5 === 0 ? 1 : 0 })) continue;
      diamond(ctx, tx, ty, colour);
    }
  }
  if (plan.level === 1 && hasSprite('iso-rug')) drawSprite(ctx, 'iso-rug', ...isoPoint(28, 4));
  drawRoomLabels(ctx);
}

/** Room names painted flat on the floor, so they never cover people. */
function drawRoomLabels(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textBaseline = 'middle';
  for (const room of plan.rooms) {
    if (room.name === 'Corridor') continue;
    const [x, y] = isoPoint(room.rect.x + 0.3, room.rect.y + room.rect.h - 0.6);
    ctx.setTransform(1, 0.5, -1, 0.5, x, y);
    ctx.fillText(room.name.toUpperCase(), 0, 0);
  }
  ctx.restore();
}

/** Low cut-away interior walls and glass partitions, one tile each. */
/** True when a person stands just behind this wall tile, where a full-height wall would hide them. */
function hides(w: WallTile, people: readonly (readonly [number, number])[]): boolean {
  return people.some(([px, py]) =>
    w.axis === 'x' ? px > w.x - 1.2 && px < w.x + 2.2 && py < w.y + 0.3 && py > w.y - 2.6 : py > w.y - 1.2 && py < w.y + 2.2 && px < w.x + 0.3 && px > w.x - 2.6,
  );
}

/** Full-height interior walls, glass and doorways, one tile each; they fade where they would hide someone. */
export function interiorWallItems(people: readonly (readonly [number, number])[]): Item[] {
  return segments.map((w) => {
    const alpha = hides(w, people) ? 0.28 : 1;
    return { depth: w.x + w.y + 0.5, box: [w.x, w.y, w.x + 1, w.y + 1] as const, draw: (ctx: CanvasRenderingContext2D) => drawWallTile(ctx, w, alpha) };
  });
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
  Pantry: '#efe3cc',
  'Café': '#efe3cc',
  'Coat check': '#e9dfd0',
};

/** The shaded side of a paint colour (×0.89 per channel). */
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): string => Math.round(v * 0.89).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

/** The paint on a wall's camera-facing side: the room in front of it (higher x or y). */
function paintFor(w: WallTile): string {
  const [fx, fy] = w.axis === 'x' ? [w.x, w.y + 1] : [w.x + 1, w.y];
  const room = plan.rooms.find((z) => within(fx, fy, z.rect));
  return (room && ROOM_PAINT[room.name]) ?? '#efe7da';
}

const WALL_LOW = 14;
const GLASS_H = 22;


/** Segment frame: 1 opens a run, 2 closes it, 0 joins on both sides. */
function segmentFrame(w: WallTile): number {
  const [dx, dy] = w.axis === 'x' ? [1, 0] : [0, 1];
  const same = (x: number, y: number): boolean => {
    const n = wallAt.get(`${x},${y}`);
    return n !== undefined && n.kind === w.kind && n.axis === w.axis && !n.door;
  };
  if (!same(w.x - dx, w.y - dy)) return 1;
  return same(w.x + dx, w.y + dy) ? 0 : 2;
}


function wallSprite(w: WallTile): string {
  const axis = w.axis;
  if (w.kind === 'glass') return w.door ? `iso-iglass-door-${axis}` : `iso-iglass-${axis}`;
  return w.door ? `iso-iwall-door-${axis}` : `iso-iwall-${axis}`;
}

function drawWallTile(ctx: CanvasRenderingContext2D, w: WallTile, alpha: number): void {
  const along = w.axis === 'x';
  const [ax, ay] = along ? isoPoint(w.x, w.y + 0.4) : isoPoint(w.x + 0.4, w.y);
  const sprite = wallSprite(w);
  if (hasSprite(sprite)) {
    const paint = paintFor(w);
    drawSprite(ctx, sprite, ax, ay, { frame: w.door ? 0 : segmentFrame(w), alpha, recolor: { '7': paint, '8': shade(paint) }, recolorKey: `paint:${paint}` });
    return;
  }
  if (w.door) return;
  const a = along ? isoPoint(w.x, w.y + 0.4) : isoPoint(w.x + 0.4, w.y);
  const b = along ? isoPoint(w.x + 1, w.y + 0.4) : isoPoint(w.x + 0.4, w.y + 1);
  const h = WALL_H - 4;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (w.kind === 'glass') {
    poly(ctx, [a, b, [b[0], b[1] - h], [a[0], a[1] - h]], 'rgba(190,228,242,0.35)', false);
    poly(ctx, [[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] - h + 2], [a[0], a[1] - h + 2]], '#6d7a86', false);
  } else {
    poly(ctx, [a, b, [b[0], b[1] - h], [a[0], a[1] - h]], paintFor(w));
    poly(ctx, [[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] - h - 3], [a[0], a[1] - h - 3]], '#6b5b4d', false);
    poly(ctx, [a, b, [b[0], b[1] - 3], [a[0], a[1] - 3]], '#a07a52', false);
  }
  ctx.restore();
}

/** Plaster and light oak for the outer walls, to match the interior palette. */
const BACK_WALL = { q: '#ebe4d8', i: '#d2c9bb', W: '#e2c79d', V: '#c6a475', U: '#9c7b55', u: '#74593d', z: '#9c7b55', L: '#cfe1e6' } as const;

const isWindow = (x: number): boolean => plan.windows.some((w) => x >= w.x && x < w.x + w.w);

export function drawWalls(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (let x = 1; x < EDGE_X; x++) {
    const sprite = isWindow(x) ? 'iso-window-x' : 'iso-wall-x';
    const [tx, ty] = isoPoint(x, WALL_ROWS);
    if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: night ? 1 : 0, recolor: BACK_WALL, recolorKey: 'backwall' })) continue;
    const a = isoPoint(x, WALL_ROWS);
    const b = isoPoint(x + 1, WALL_ROWS);
    poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], x % 2 === 0 ? '#e8dac0' : '#e2d3b8');
  }
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    const [tx, ty] = isoPoint(1, y);
    if (hasSprite('iso-wall-y') && drawSprite(ctx, 'iso-wall-y', tx, ty, { recolor: BACK_WALL, recolorKey: 'backwall' })) continue;
    const a = isoPoint(1, y);
    const b = isoPoint(1, y + 1);
    poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], y % 2 === 0 ? '#d6c6a8' : '#cdbd9f');
  }
}

/** A point on the back wall's face: `tx` along the wall, `h` px above the floor. */
function onBackWall(tx: number, h: number): [number, number] {
  const [x, y] = isoPoint(tx, WALL_ROWS);
  return [Math.round(x), Math.round(y - h)];
}

function drawWhiteboard(ctx: CanvasRenderingContext2D, todos: readonly TodoItem[]): void {
  const x0 = WHITEBOARD.x + 0.15;
  const x1 = WHITEBOARD.x + WHITEBOARD.w - 0.15;
  poly(ctx, [onBackWall(x0, 10), onBackWall(x1, 10), onBackWall(x1, 34), onBackWall(x0, 34)], '#5b5560');
  poly(ctx, [onBackWall(x0 + 0.1, 12), onBackWall(x1 - 0.1, 12), onBackWall(x1 - 0.1, 32), onBackWall(x0 + 0.1, 32)], '#f4f1e8', false);
  todos.slice(0, 6).forEach((todo, i) => {
    const h = 29 - i * 3;
    const len = 1.2 + (todo.text.length % 4) * 0.6;
    const colour = todo.status === 'completed' ? '#3f8f55' : todo.status === 'in_progress' ? '#d9822b' : '#3b3946';
    poly(ctx, [onBackWall(x0 + 0.5, h), onBackWall(x0 + 0.5 + len, h), onBackWall(x0 + 0.5 + len, h - 1), onBackWall(x0 + 0.5, h - 1)], colour, false);
  });
}

const BUILD_FRAME = { none: 0, pass: 1, running: 2, fail: 3 } as const;

function hang(ctx: CanvasRenderingContext2D, name: string, tx: number, h: number, frame = 0): void {
  if (!hasSprite(name)) return;
  const [x, y] = onBackWall(tx, h);
  drawSprite(ctx, name, x, y, { frame });
}

/** Things on the back wall: whiteboard, build light, file wall, clock, pictures, meeting-room TV. */
export function drawWallDecor(ctx: CanvasRenderingContext2D, w: WorldState, meetingBusy: boolean): void {
  drawWhiteboard(ctx, w.boardTodos);
  hang(ctx, 'iso-build-light', BUILD_LIGHT.x + 0.5, 22, BUILD_FRAME[w.build]);
  hang(ctx, 'iso-file-wall', FILE_WALL.x + FILE_WALL.w / 2, 8, w.files.length > 4 ? 1 : 0);
  hang(ctx, 'iso-wall-clock', 7.5, 26);
  hang(ctx, 'iso-wall-frame', 25.5, 18, 0);
  hang(ctx, 'iso-wall-frame', 32, 18, 1);
  if (meetingBusy && hasSprite('iso-tv')) {
    const [x, y] = isoPoint(27, WALL_ROWS);
    drawSprite(ctx, 'iso-tv', x, y, { frame: 1 + (Math.floor(w.t / 6000) % 2) });
  }
}

const SILL = { q: '#ebe4d8', i: '#d2c9bb' } as const;

/** The cut-away walls facing the camera: a low sill along the front and the right side. */
export function sillItems(): Item[] {
  const items: Item[] = [];
  for (let x = 1; x < EDGE_X; x++) {
    const entrance = plan.entrance && (x === plan.entrance.x || x === plan.entrance.x + 1);
    items.push({
      depth: x + FRONT_Y + 0.05,
      draw: (ctx) => {
        const [sx, sy] = isoPoint(x, FRONT_Y);
        if (entrance) {
          if (x === plan.entrance!.x && hasSprite('iso-revolving-door')) drawSprite(ctx, 'iso-revolving-door', sx, sy, { frame: Math.floor(Date.now() / 400) % 3 });
          return;
        }
        if (hasSprite('iso-sill-x') && drawSprite(ctx, 'iso-sill-x', sx, sy, { recolor: SILL, recolorKey: 'sill' })) return;
        const b = isoPoint(x + 1, FRONT_Y);
        poly(ctx, [[sx, sy], b, [b[0], b[1] - 6], [sx, sy - 6]], '#d8cbb3');
      },
    });
  }
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    if (LIFT_DOORS.some((d) => d.y === y)) continue;
    items.push({
      depth: EDGE_X + y + 0.05,
      draw: (ctx) => {
        const [sx, sy] = isoPoint(EDGE_X, y);
        if (hasSprite('iso-sill-y') && drawSprite(ctx, 'iso-sill-y', sx, sy, { recolor: SILL, recolorKey: 'sill' })) return;
        const b = isoPoint(EDGE_X, y + 1);
        poly(ctx, [[sx, sy], b, [b[0], b[1] - 6], [sx, sy - 6]], '#b9ab92');
      },
    });
  }
  return items;
}

/** Lift doors open while someone is stepping in or out, and close behind them. */
export class LiftDoors {
  private open = 0;

  update(dt: number, someoneNear: boolean): void {
    this.open = Math.max(0, Math.min(1, this.open + (someoneNear ? 3 : -2) * dt));
  }

  frame(): number {
    return Math.round(this.open * 3);
  }
}

/** The office-storey half of the glass lift: back glass, cab, doors and front glass. Riders sort between. */
/** Lift doors, call panel and floor indicator on the storey being drawn. */
export function liftDoorItems(doors: LiftDoors): Item[] {
  const door = LIFT_DOORS[0]!;
  const at = (name: string, x: number, y: number, frame: number) => (ctx: CanvasRenderingContext2D) => {
    if (hasSprite(name)) drawSprite(ctx, name, ...isoPoint(x, y), { frame });
  };
  return [
    { depth: door.x + door.y + 0.5, draw: at('iso-elevator-doors', EDGE_X, door.y, doors.frame()) },
    { depth: door.x + door.y + 0.6, draw: at('iso-elevator-panel', EDGE_X, door.y + 2, doors.frame() > 0 ? 1 : 0) },
    { depth: door.x + door.y + 0.6, draw: at('iso-elevator-indicator', EDGE_X, door.y + 0.65, plan.level) },
  ];
}

/** One storey of the glass shaft: back glass (before the cab and riders) or front glass (after). */
export function drawShaft(ctx: CanvasRenderingContext2D, level: number, part: 'back' | 'front'): void {
  const name = `iso-elevator-shaft-${part}`;
  if (hasSprite(name)) drawSprite(ctx, name, ...isoPoint(LIFT_SHAFT.x, LIFT_SHAFT.y, level));
}

/** The cab at a height between storeys (level may be fractional while it travels). */
export function drawCab(ctx: CanvasRenderingContext2D, level: number, lit: boolean): void {
  if (!hasSprite('iso-elevator-cab')) return;
  const low = Math.floor(level);
  const [x, y] = isoPoint(LIFT_CAB.x + 0.5, LIFT_CAB.y, low);
  drawSprite(ctx, 'iso-elevator-cab', x, Math.round(y - (level - low) * (isoPoint(0, 0, 0)[1] - isoPoint(0, 0, 1)[1])), { frame: lit ? 1 : 0 });
}
