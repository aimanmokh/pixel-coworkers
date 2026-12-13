import type { FloorPlan } from '../core/floorplan';
import { typeOfRoom } from '../core/room-types';
import type { Dir, Furniture, Room } from '../core/office';
import { BuildFlash, MeetingMemory, tvMode, type TvMode } from './meeting-life';
import { drawCarafeLevel, drawLampLit, drawOpenLaptop, drawSketch, drawSwatches, drawTvScreen } from './room-life-draw';
import { easelFrame, lampOn, sketchFor } from './studio-life';
import type { WorldState } from './world';

/**
 * Per-frame state behind the boardroom's and studio's reactions: which rooms are in use, who sits
 * where, the meeting's memory and the last test result. iso.ts calls `updateLife` once a frame,
 * then asks it for frames, chair offsets and overlays while drawing.
 */

export interface LifePerson {
  readonly x: number;
  readonly y: number;
  readonly seated: boolean;
}

interface LifeFrame {
  readonly plan: FloorPlan;
  readonly w: WorldState;
  readonly night: boolean;
  readonly now: number;
  readonly used: ReadonlySet<string>;
  readonly seats: ReadonlySet<string>;
  readonly seatedIn: ReadonlyMap<string, number>;
  readonly flash: 'pass' | 'fail' | null;
}

const meeting = new MeetingMemory();
const builds = new BuildFlash();
let frame: LifeFrame | null = null;

const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const roomAt = (plan: FloorPlan, x: number, y: number): Room | undefined => plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => inRect(x, y, q)));
const isMeetingRoom = (room: Room | undefined): boolean => room !== undefined && typeOfRoom(room) === 'meeting';
const key = (x: number, y: number): string => `${x},${y}`;

/** Take stock of the office for this frame. */
export function updateLife(plan: FloorPlan, w: WorldState, people: readonly LifePerson[], night: boolean, now: number): void {
  const used = new Set<string>();
  const seats = new Set<string>();
  const seatedIn = new Map<string, number>();
  const seatKeys = new Set(plan.seats.map((s) => key(s.x, s.y)));
  for (const p of people) {
    const [tx, ty] = [Math.floor(p.x), Math.floor(p.y)];
    const room = roomAt(plan, tx, ty)?.name;
    if (room) used.add(room);
    if (!p.seated || !seatKeys.has(key(tx, ty))) continue;
    seats.add(key(tx, ty));
    if (room) seatedIn.set(room, (seatedIn.get(room) ?? 0) + 1);
  }
  const board = plan.rooms.find(isMeetingRoom);
  const boardSeats = new Set([...seats].filter((k) => board && roomAt(plan, ...(k.split(',').map(Number) as [number, number]))?.name === board.name));
  meeting.update(now, boardSeats, board !== undefined && used.has(board.name));
  frame = { plan, w, night, now, used, seats, seatedIn, flash: builds.at(w.build, now) };
}

function tvModeOf(f: Furniture): TvMode {
  if (!frame) return 'on';
  const room = roomAt(frame.plan, f.rect.x, f.rect.y);
  const name = room?.name ?? '';
  return tvMode({ inUse: frame.used.has(name), seated: frame.seatedIn.get(name) ?? 0, meeting: isMeetingRoom(room), todos: frame.w.boardTodos.length, flash: frame.flash, now: frame.now });
}

/** The sprite frame a piece shows, when its room's life decides it (TVs and the studio board). */
export function lifeFrame(f: Furniture): number | undefined {
  if (!frame) return undefined;
  if (f.kind === 'tvStand') return tvModeOf(f) === 'on' ? 1 : 0;
  if (f.kind === 'easel') return easelFrame(frame.w.studioBusy, frame.w.files);
  return undefined;
}

/** How far a chair is pushed out from its table (tiles along y): a chair someone just got up from. */
export function chairShift(x: number, y: number, face: Dir): number {
  if (!frame || frame.seats.has(key(x, y)) || !meeting.askew(key(x, y), frame.now)) return 0;
  // Each chair is left at its own angle of out: 0.14, 0.21 or 0.28 of a tile
  const out = 0.14 + ((x * 7 + y * 3) % 3) * 0.07;
  if (face === 'down') return -out;
  return face === 'up' ? out : 0;
}

/** Overlays drawn right after a piece's sprite, at its anchor (ax, ay). */
export function drawLife(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number): void {
  if (!frame) return;
  if (f.kind === 'tvStand') drawTvScreen(ctx, f.rect.h > f.rect.w ? 'iso-tv-stand' : 'iso-tv-stand-y', ax, ay, tvModeOf(f), frame.w.boardTodos);
  else if (f.kind === 'table' && f.rect.w >= 6) drawTableLife(ctx, f, ax, ay);
  else if (f.kind === 'drawingDesk') drawDeskLife(ctx, f, ax, ay);
  else if (f.kind === 'materialShelf') drawSwatches(ctx, ax, ay, frame.w.swatches);
}

function drawTableLife(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number): void {
  const { x, y, w, h } = f.rect;
  for (let sx = x; sx < x + w; sx++) {
    if (frame!.seats.has(key(sx, y - 1))) drawOpenLaptop(ctx, sx, y + 0.3, false);
    if (frame!.seats.has(key(sx, y + h))) drawOpenLaptop(ctx, sx, y + h - 0.3, true);
  }
  drawCarafeLevel(ctx, ax, ay, meeting.carafeLevel(frame!.now));
}

function drawDeskLife(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number): void {
  const fr = frame!;
  const sketch = sketchFor(fr.w.files);
  if (sketch) drawSketch(ctx, ax, ay, sketch, fr.w.swatches);
  const room = roomAt(fr.plan, f.rect.x, f.rect.y)?.name ?? '';
  if (lampOn(fr.w.studioBusy, fr.night, fr.used.has(room))) drawLampLit(ctx, ax, ay);
}

/** Whether the drawing desk's lamp is on (for its light pool at night). */
export function deskLampOn(f: Furniture): boolean {
  if (!frame || f.kind !== 'drawingDesk') return false;
  const room = roomAt(frame.plan, f.rect.x, f.rect.y)?.name ?? '';
  return lampOn(frame.w.studioBusy, frame.night, frame.used.has(room));
}

/** Briefs pinned on the meeting room's glass: one per person sitting in the meeting. */
export function briefsPinned(): number {
  if (!frame) return 0;
  const board = frame.plan.rooms.find(isMeetingRoom);
  return board ? frame.seatedIn.get(board.name) ?? 0 : 0;
}

/** Whether the TV is showing anything (for its glow at night). */
export function tvOn(f: Furniture): boolean {
  return f.kind === 'tvStand' && tvModeOf(f) !== 'off';
}
