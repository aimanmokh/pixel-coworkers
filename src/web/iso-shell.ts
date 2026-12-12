import { BUILD_LIGHT, FILE_WALL, FLOOR_WALLS, insideFloor, WHITEBOARD } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { COLS, ROWS, WALL_ROWS, type Rect, type WallTile } from '../core/office';
import type { TodoItem } from '../core/types';
import { drawSprite, hasSprite } from './atlas';
import { diamond, isoPoint, poly, WALL_H, type Item } from './iso-proj';
import type { WorldState } from './world';
import { shownPlan } from './shown-plan';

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

/** Low cut-away interior walls and glass partitions, one tile each. */
/** Low walls, Habbo-style: about half a person tall, so every room stays in view. */
const LOW_WALL_H = 15;
const LOW_GLASS_H = 18;
const THICK = 0.22;

interface Run {
  readonly axis: 'x' | 'y';
  readonly kind: 'wall' | 'glass';
  /** Footprint in tiles: [x0, y0, x1, y1). */
  readonly box: readonly [number, number, number, number];
  readonly paint: string;
}

/** Join neighbouring wall tiles of the same kind and direction into straight runs (doorways break them). */
function runsOf(tiles: readonly { x: number; y: number; axis: 'x' | 'y'; kind: 'wall' | 'glass'; paint: string }[], offset: number): Run[] {
  const runs: Run[] = [];
  const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
  const byKey = new Map(tiles.map((t) => [key(t), t] as const));
  const used = new Set<string>();
  for (const t of tiles) {
    if (used.has(key(t))) continue;
    const [dx, dy] = t.axis === 'x' ? [1, 0] : [0, 1];
    let start = t;
    for (;;) {
      const prev = byKey.get(`${start.x - dx},${start.y - dy}`);
      if (!prev || prev.axis !== t.axis || prev.kind !== t.kind || prev.paint !== t.paint || used.has(key(prev))) break;
      start = prev;
    }
    let len = 0;
    for (let cur: typeof t | undefined = start; cur && cur.axis === t.axis && cur.kind === t.kind && cur.paint === t.paint && !used.has(key(cur)); cur = byKey.get(`${cur.x + dx},${cur.y + dy}`)) {
      used.add(key(cur));
      len++;
    }
    const box: Run['box'] =
      t.axis === 'x' ? [start.x, start.y + offset, start.x + len, start.y + offset + THICK] : [start.x + offset, start.y, start.x + offset + THICK, start.y + len];
    runs.push({ axis: t.axis, kind: t.kind, box, paint: t.paint });
  }
  return runs;
}

function runItem(run: Run): Item {
  const [x0, y0, x1, y1] = run.box;
  return { depth: x1 + y1 - 1, box: run.box, draw: (ctx) => drawLowWall(ctx, run) };
}

/** A thin low prism: top cap, the +y face and the +x face, with a skirting line; glass is see-through with a rail. */
function drawLowWall(ctx: CanvasRenderingContext2D, run: Run): void {
  const [x0, y0, x1, y1] = run.box;
  const glass = run.kind === 'glass';
  const h = glass ? LOW_GLASS_H : LOW_WALL_H;
  const up = (p: [number, number]): [number, number] => [p[0], p[1] - h];
  const a = isoPoint(x0, y0);
  const b = isoPoint(x1, y0);
  const c = isoPoint(x1, y1);
  const d = isoPoint(x0, y1);
  if (glass) {
    poly(ctx, [d, c, up(c), up(d)], 'rgba(190,228,242,0.32)', false);
    poly(ctx, [b, c, up(c), up(b)], 'rgba(160,205,225,0.4)', false);
    poly(ctx, [up(a), up(b), up(c), up(d)], '#6f7b89');
    for (let t = run.axis === 'x' ? x0 : y0; t <= (run.axis === 'x' ? x1 : y1) + 1e-6; t += 1) {
      const p = run.axis === 'x' ? isoPoint(t, y1) : isoPoint(x1, t);
      ctx.fillStyle = '#6f7b89';
      ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - h, 1, h);
    }
    return;
  }
  poly(ctx, [d, c, up(c), up(d)], run.paint);
  poly(ctx, [b, c, up(c), up(b)], shade(run.paint));
  poly(ctx, [d, c, [c[0], c[1] - 3], [d[0], d[1] - 3]], '#bd8346', false);
  poly(ctx, [up(a), up(b), up(c), up(d)], '#fbf6ee');
}

/** Interior walls and glass, as low runs. */
export function interiorWallItems(_people: readonly (readonly [number, number])[]): Item[] {
  const tiles = FLOOR_WALLS[0]!.filter((w) => !w.door).map((w) => ({ x: w.x, y: w.y, axis: w.axis, kind: w.kind, paint: paintFor(w) }));
  return runsOf(tiles, 0.5 - THICK / 2).map(runItem);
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
  const room = roomAt(fx, fy);
  return (room && ROOM_PAINT[room.name]) ?? '#efe7da';
}




const isWindow = (x: number): boolean => plan().windows.some((w) => x >= w.x && x < w.x + w.w);

/** Back walls follow the footprint's back edges (facing -y and -x); terraces get railings instead. */
export function outerWallItems(night: boolean, people: readonly (readonly [number, number])[]): Item[] {
  const items: Item[] = [];
  const low: { x: number; y: number; axis: 'x' | 'y'; kind: 'wall'; paint: string }[] = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y)) continue;
      for (const axis of ['x', 'y'] as const) {
        const open = axis === 'x' ? !inside(x, y - 1) : !inside(x - 1, y);
        if (!open) continue;
        const backmost = axis === 'x' ? y === WALL_ROWS : x === 1;
        if (backmost || outdoorAt(x, y)) items.push(edgeItem(x, y, axis, night, people));
        else low.push({ x, y, axis, kind: 'wall', paint: ROOM_PAINT[roomAt(x, y)?.name ?? ''] ?? '#efe6d6' });
      }
    }
  }
  return [...items, ...runsOf(low, -THICK).map(runItem)];
}

function edgeItem(x: number, y: number, axis: 'x' | 'y', night: boolean, people: readonly (readonly [number, number])[]): Item {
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
        if (hasSprite(rail)) drawSprite(ctx, rail, tx, ty, { frame: 0 });
        return;
      }
      const windowed = axis === 'x' ? (y === WALL_ROWS ? isWindow(x) : x % 4 === 1 || x % 4 === 2) : y % 5 === 2 || y % 5 === 3;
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
}

/** Posters, pictures and a clock along free stretches of the back wall (not over windows or the whiteboard). */
function wallArtSpots(): { name: string; x: number; h: number; frame: number }[] {
  const busy = (x: number): boolean =>
    isWindow(x) || isWindow(x + 1) || (x >= WHITEBOARD.x - 1 && x <= FILE_WALL.x + FILE_WALL.w) || !inside(Math.floor(x), WALL_ROWS);
  const spots: { name: string; x: number; h: number; frame: number }[] = [];
  let clock = false;
  for (let x = 3; x < EDGE_X - 2; x += 5) {
    if (busy(x)) continue;
    const h = hashOf(x);
    if (!clock) {
      spots.push({ name: 'iso-wall-clock', x: x + 0.5, h: 24, frame: new Date().getHours() % 12 });
      clock = true;
    } else if (h % 2 === 0) spots.push({ name: 'iso-poster', x: x + 0.5, h: 12, frame: h % 4 });
    else spots.push({ name: 'iso-wall-frame', x: x + 0.5, h: 18, frame: h % 4 });
  }
  return spots;
}

/** The cut-away walls facing the camera: a low sill along the front and the right side. */
/** Front railings on terraces, and the revolving door in the ground floor's front edge. */
export function sillItems(): Item[] {
  const items: Item[] = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!inside(x, y) || !outdoorAt(x, y)) continue;
      if (!inside(x, y + 1)) items.push(spriteAt('iso-rail-x', x, y + 1, x + y + 1.05));
      if (!inside(x + 1, y)) items.push(spriteAt('iso-rail-y', x + 1, y, x + y + 1.05));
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

function spriteAt(name: string, x: number, y: number, depth: number): Item {
  return { depth, draw: (ctx) => void (hasSprite(name) && drawSprite(ctx, name, ...isoPoint(x, y))) };
}
