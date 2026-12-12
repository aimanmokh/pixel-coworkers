import { BUILD_LIGHT, FILE_WALL, LIFT_CAB, LIFT_DOORS, LIFT_SHAFT, RIGHT_WALL, ROOMS, ROWS, WALL_ROWS, WALLS, WHITEBOARD, WINDOWS, type Rect, type WallTile } from '../core/office';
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

function floorAt(x: number, y: number): { sprite: string; colour: string } {
  const room = ROOMS.find((z) => within(x, y, z.rect));
  return room ? { sprite: room.floor, colour: room.colour } : { sprite: 'iso-floor-wood', colour: (x + y) % 2 === 0 ? '#c4956a' : '#bb8d62' };
}

export function drawFloor(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      const [tx, ty] = isoPoint(x, y);
      const { sprite, colour } = floorAt(x, y);
      if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty)) continue;
      diamond(ctx, tx, ty, colour);
    }
  }
  const [rx, ry] = isoPoint(28, 4);
  if (hasSprite('iso-rug')) drawSprite(ctx, 'iso-rug', rx, ry);
  drawRoomLabels(ctx);
}

/** Room names painted flat on the floor, so they never cover people. */
function drawRoomLabels(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textBaseline = 'middle';
  for (const room of ROOMS) {
    if (room.name === 'Corridor') continue;
    const [x, y] = isoPoint(room.rect.x + 0.3, room.rect.y + room.rect.h - 0.6);
    ctx.setTransform(1, 0.5, -1, 0.5, x, y);
    ctx.fillText(room.name.toUpperCase(), 0, 0);
  }
  ctx.restore();
}

/** Low cut-away interior walls and glass partitions, one tile each. */
export function interiorWallItems(): Item[] {
  return WALLS.map((w) => ({ depth: w.x + w.y + 0.5, box: [w.x, w.y, w.x + 1, w.y + 1] as const, draw: (ctx: CanvasRenderingContext2D) => drawWallTile(ctx, w) }));
}

const WALL_LOW = 14;
const GLASS_H = 22;

const wallAt = new Map(WALLS.map((w) => [`${w.x},${w.y}`, w] as const));

/** Segment frame: 1 opens a run, 2 closes it, 0 joins on both sides. */
function segmentFrame(w: WallTile): number {
  const [dx, dy] = w.axis === 'x' ? [1, 0] : [0, 1];
  const same = (x: number, y: number): boolean => {
    const n = wallAt.get(`${x},${y}`);
    return n !== undefined && n.kind === w.kind && n.axis === w.axis;
  };
  if (!same(w.x - dx, w.y - dy)) return 1;
  return same(w.x + dx, w.y + dy) ? 0 : 2;
}

function drawWallTile(ctx: CanvasRenderingContext2D, w: WallTile): void {
  const along = w.axis === 'x';
  const sprite = w.kind === 'glass' ? (along ? 'iso-glass-x' : 'iso-glass') : along ? 'iso-wall-low-x' : 'iso-wall-low-y';
  const [ax, ay] = along ? isoPoint(w.x, w.y + 0.4) : isoPoint(w.x + 0.4, w.y);
  if (hasSprite(sprite) && drawSprite(ctx, sprite, ax, ay, { frame: segmentFrame(w) })) return;
  const a = along ? isoPoint(w.x, w.y + 0.4) : isoPoint(w.x + 0.4, w.y);
  const b = along ? isoPoint(w.x + 1, w.y + 0.4) : isoPoint(w.x + 0.4, w.y + 1);
  const h = w.kind === 'glass' ? GLASS_H : WALL_LOW;
  if (w.kind === 'glass') {
    poly(ctx, [a, b, [b[0], b[1] - h], [a[0], a[1] - h]], 'rgba(190,228,242,0.35)', false);
    poly(ctx, [[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] - h + 2], [a[0], a[1] - h + 2]], '#8c9aa8', false);
    return;
  }
  poly(ctx, [a, b, [b[0], b[1] - h], [a[0], a[1] - h]], along ? '#e2d6be' : '#cfc1a5');
  poly(ctx, [[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] - h - 2], [a[0], a[1] - h - 2]], '#5b4a3c', false);
}

const isWindow = (x: number): boolean => WINDOWS.some((w) => x >= w.x && x < w.x + w.w);

export function drawWalls(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (let x = 1; x < EDGE_X; x++) {
    const sprite = isWindow(x) ? 'iso-window-x' : 'iso-wall-x';
    const [tx, ty] = isoPoint(x, WALL_ROWS);
    if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: night ? 1 : 0 })) continue;
    const a = isoPoint(x, WALL_ROWS);
    const b = isoPoint(x + 1, WALL_ROWS);
    poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], x % 2 === 0 ? '#e8dac0' : '#e2d3b8');
  }
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    const [tx, ty] = isoPoint(1, y);
    if (hasSprite('iso-wall-y') && drawSprite(ctx, 'iso-wall-y', tx, ty)) continue;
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

/** The cut-away walls facing the camera: a low sill along the front and the right side. */
export function sillItems(): Item[] {
  const items: Item[] = [];
  for (let x = 1; x < EDGE_X; x++) {
    items.push({
      depth: x + FRONT_Y + 0.05,
      draw: (ctx) => {
        const [sx, sy] = isoPoint(x, FRONT_Y);
        if (hasSprite('iso-sill-x') && drawSprite(ctx, 'iso-sill-x', sx, sy)) return;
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
        if (hasSprite('iso-sill-y') && drawSprite(ctx, 'iso-sill-y', sx, sy)) return;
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
export function liftItems(doors: LiftDoors, t: number): Item[] {
  const s = LIFT_SHAFT;
  const at = (x: number, y: number): [number, number] => isoPoint(x, y);
  const sprite = (name: string, x: number, y: number, frame?: number) => (ctx: CanvasRenderingContext2D) => {
    const [px, py] = at(x, y);
    if (hasSprite(name)) drawSprite(ctx, name, px, py, frame === undefined ? { t } : { frame });
  };
  const door = LIFT_DOORS[0]!;
  return [
    { depth: s.x + s.y - 0.5, draw: sprite('iso-elevator-shaft-back', s.x, s.y) },
    { depth: LIFT_CAB.x + LIFT_CAB.y - 0.4, draw: sprite('iso-elevator-cab', LIFT_CAB.x + 0.5, LIFT_CAB.y, doors.frame() > 0 ? 1 : 0) },
    { depth: door.x + door.y + 0.5, draw: sprite('iso-elevator-doors', EDGE_X, door.y, doors.frame()) },
    {
      depth: door.x + door.y + 0.6,
      draw: (ctx) => {
        const [x, y] = isoPoint(EDGE_X, door.y + 2);
        if (hasSprite('iso-elevator-panel')) drawSprite(ctx, 'iso-elevator-panel', x, y, { frame: doors.frame() > 0 ? 1 : 0 });
        const [ix, iy] = isoPoint(EDGE_X, door.y + 0.65);
        if (hasSprite('iso-elevator-indicator')) drawSprite(ctx, 'iso-elevator-indicator', ix, iy, { frame: 1 });
      },
    },
    { depth: s.x + s.w + s.y + s.h, draw: sprite('iso-elevator-shaft-front', s.x, s.y) },
  ];
}
