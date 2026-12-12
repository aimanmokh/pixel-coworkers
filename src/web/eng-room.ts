import type { Furniture, Rect } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { doorOpen, rackFrame, type RackLoad } from './eng-detail';
import { isoPoint, type Item } from './iso-proj';
import { shownPlan } from './shown-plan';
import type { WorldState } from './world';

/**
 * Engineering and its server room as they react to the work: racks that blink with load and light
 * a strip per dev server, the server door that swings for whoever passes, crumpled paper in the bin,
 * and desk clutter that tells you what each desk's owner is up to (context, subagents, files read).
 */

/** How long an API error keeps the racks and the status screen flashing. */
export const ALARM_MS = 4000;
/** How long a folder fetched from the cabinet stays on the desk. */
const FOLDER_MS = 45_000;
/** How long the terminal shows how its last command ended. */
const VERDICT_MS = 2500;

const within = (x: number, y: number, r: Rect): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const roomNameAt = (x: number, y: number): string => shownPlan().rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => within(x, y, q)))?.name ?? '';

export const alarmOn = (w: WorldState): boolean => w.eng.apiErrorAt !== null && w.t - w.eng.apiErrorAt < ALARM_MS;

export function rackLoad(w: WorldState): RackLoad {
  return { servers: w.serversUp, load: w.terminalBusy, alarm: alarmOn(w) };
}

/** This rack's place in the row (left to right), so the strips fill from the first rack. */
function rackIndex(f: Furniture): number {
  const racks = shownPlan().furniture.filter((r) => r.kind === 'rack').sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y);
  return Math.max(0, racks.findIndex((r) => r.rect.x === f.rect.x && r.rect.y === f.rect.y));
}

export const rackFrameOf = (f: Furniture, w: WorldState): number => rackFrame(rackIndex(f), rackLoad(w), w.t);

/** The terminal's screen text turns red when the last command failed, green when it passed, for a moment. */
export function terminalVerdict(w: WorldState): { recolor: Record<string, string>; recolorKey: string } | null {
  const c = w.eng.command;
  if (!c || c.ok === null || c.endedAt === null || w.t - c.endedAt > VERDICT_MS) return null;
  return c.ok ? { recolor: { R: '#55d68a' }, recolorKey: 'term-pass' } : { recolor: { R: '#e05d5d' }, recolorKey: 'term-fail' };
}

/** The status screen's glass blinks amber while an API error is fresh. */
export function statusAlarm(w: WorldState): { recolor: Record<string, string>; recolorKey: string } | null {
  if (!alarmOn(w) || Math.floor(w.t / 300) % 2 === 1) return null;
  return { recolor: { Q: '#c2650c' }, recolorKey: 'status-alarm' };
}

/* ---- the server-room door ---------------------------------------------------------------- */

/** Doorways in walls along y that lead into a server room (the room on their +x side). */
function serverDoors(): { x: number; y: number }[] {
  const plan = shownPlan();
  return plan.doorways.filter((d) => roomNameAt(d.x + 1, d.y) === 'Server room' && roomNameAt(d.x - 1, d.y) !== 'Server room');
}

/** A steel door in each server-room doorway: shut, or swung into the room while someone passes. */
export function serverDoorItems(people: readonly (readonly [number, number])[]): Item[] {
  if (!hasSprite('iso-server-door-y')) return [];
  return serverDoors().map((d) => {
    const open = doorOpen(d, people);
    const box = open ? ([d.x + 0.5, d.y + 0.84, d.x + 1.36, d.y + 0.94] as const) : ([d.x + 0.42, d.y, d.x + 0.58, d.y + 1] as const);
    return { depth: box[2] + box[3] - 1, box, draw: (ctx) => void drawSprite(ctx, 'iso-server-door-y', ...isoPoint(d.x, d.y), { frame: open ? 1 : 0 }) };
  });
}

/* ---- the paper bin ----------------------------------------------------------------------- */

/** Crumpled paper on Engineering's bins after failed runs: one ball, two, then a pile; the cleaner empties them at night. */
export function drawBinPapers(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, ax: number, ay: number): void {
  const n = w.eng.binPapers;
  if (n === 0 || roomNameAt(f.rect.x, f.rect.y) !== 'Engineering' || !hasSprite('iso-paper-balls')) return;
  drawSprite(ctx, 'iso-paper-balls', ax, ay, { frame: n >= 4 ? 2 : n >= 2 ? 1 : 0 });
}

/* ---- desk clutter ------------------------------------------------------------------------ */

type Spot = 'monitor2' | 'succulent' | 'mug' | 'papers' | 'notes' | 'stack' | 'folder';

/** Where things sit on a desk top (tile units across the desk, x along it, y across it). */
const FRONT: Readonly<Record<Spot, readonly [number, number]>> = {
  monitor2: [2.375, 0.25], succulent: [2.375, 0.25], mug: [2.47, 0.66], papers: [1.97, 0.66], notes: [2.09, 0.28], stack: [0.45, 0.3], folder: [0.8, 0.66],
};
/**
 * A back-row desk: its sitter is on the -y side, the monitor on the +y edge (x 1.0..2.3), and the
 * front desk's monitors stand just beyond it, so clutter goes to the two ends where it stays in view.
 */
const BACK: Readonly<Record<Spot, readonly [number, number]>> = {
  monitor2: [2.75, 0.35], succulent: [2.75, 0.35], mug: [2.5, 0.28], papers: [0.55, 0.32], notes: [0.8, 0.28], stack: [0.4, 0.62], folder: [2.6, 0.55],
};
const DESK_TOP = 16;

/** Screen offset from a desk sprite's anchor of a spot on its top. */
export function deskSpot(back: boolean, spot: Spot): [number, number] {
  const [x, y] = (back ? BACK : FRONT)[spot];
  return [Math.round((x - y) * 16), Math.round((x + y) * 8 - DESK_TOP)];
}

/** Context share to stack frame: nothing below half, then taller, then a red tab when nearly full. */
export function stackFrame(share: number | undefined): number | null {
  if (share === undefined || share < 0.5) return null;
  if (share >= 0.9) return 3;
  return share >= 0.75 ? 2 : share >= 0.62 ? 1 : 0;
}

const STICKY = ['#ffd86b', '#f28bb0', '#a9d8ff', '#b9e88a'] as const;

/** The extras a desk shows about its owner: a printout stack for a filling context, a folder from the cabinet, a sticky note per subagent out. */
export function drawDeskExtras(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, ax: number, ay: number): void {
  const desk = f.desk ?? -1;
  const back = f.kind === 'deskBack';
  const put = (name: string, spot: Spot, frame = 0): void => {
    if (!hasSprite(name)) return;
    const [dx, dy] = deskSpot(back, spot);
    drawSprite(ctx, name, ax + dx, ay + dy, { frame });
  };
  const stack = stackFrame(w.eng.deskContext.get(desk));
  if (stack !== null) put('iso-desk-stack', 'stack', stack);
  const folder = w.eng.deskFolderAt.get(desk);
  if (folder !== undefined && w.t - folder < FOLDER_MS) put('iso-desk-folder', 'folder');
  drawStickies(ctx, w.eng.deskSubagents.get(desk) ?? 0, back, ax, ay);
}

/** Up to four sticky notes along the top of the monitor, one per subagent out working. */
function drawStickies(ctx: CanvasRenderingContext2D, n: number, back: boolean, ax: number, ay: number): void {
  const [x0, y0] = back ? [5, -17] : [11, -23];
  for (let i = 0; i < Math.min(4, n); i++) {
    const x = ax + x0 + i * 3;
    const y = ay + y0 + Math.floor((i * 3) / 2);
    ctx.fillStyle = '#2a2233';
    ctx.fillRect(x - 1, y - 1, 4, 4);
    ctx.fillStyle = STICKY[i]!;
    ctx.fillRect(x, y, 2, 2);
  }
}
