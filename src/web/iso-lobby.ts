import type { FloorPlan } from '../core/floorplan';
import type { RoomType } from '../core/layout-doc/types';
import { firstRoomOfType, roomTypeNamed } from '../core/room-types';
import { TILE, WALL_ROWS, type Dir, type Furniture, type FurnitureKind, type Rect } from '../core/office';
import { FRAME } from '../core/building';
import type { Tile } from '../core/path';
import { blinking } from '../core/mood';
import { drawSprite, hasSprite, type DrawOptions } from './atlas';
import { drawIsoPerson } from './iso-person';
import { isoPoint, type Item } from './iso-proj';
import { roomAt } from './lobby-world';
import type { Palette as PersonPalette, Pose } from './person';
import { lookFor } from './people/look';
import { shownPlan } from './shown-plan';
import { TINY_ADVANCE, tinyPixels, tinyStepped, tinyWidth } from './tiny-font';
import { isNight, type WorldState } from './world';

/**
 * The lobby, mail room and game lounge's states, traces and small motions (the lobby detail pass):
 * the revolving door that turns only when someone goes through and coasts to a stop, the
 * receptionist on duty in office hours, the check-in totem's screen, the parcels, letters, copier,
 * shredder, bell, logo ticker, lounge TV and arcade, the coats in their owners' colours, the wet
 * mat and umbrellas on a wet day, the mess a place leaves for a while after it is used, and the
 * daylight through the lounge windows. Everything here reads WorldState; nothing here decides.
 */

/** The rooms this pass looks after. */
const LOBBY_TYPES: ReadonlySet<RoomType> = new Set<RoomType>(['lobby', 'mail', 'lounge']);
/** The front band's rooms (lobby, mail room, game lounge), by type: the named room in the drawn plan. */
export const isLobbyRoom = (name: string | null): boolean => LOBBY_TYPES.has(roomTypeNamed(shownPlan(), name) ?? 'other');

const since = (at: number | null, now: number): number => (at === null ? Infinity : now - at);
const tileHash = (x: number, y: number): number => (Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0) % 1000;
const wet = (w: WorldState): boolean => w.weather === 'rain' || w.weather === 'snow';

/** One pixel, in screen space. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

/** Pixels relative to a sprite's own top-left, given its anchor and where the anchor is drawn. */
function spritePx(ax: number, ay: number, anchor: readonly [number, number]): (sx: number, sy: number) => [number, number] {
  return (sx, sy) => [ax - anchor[0] + sx, ay - anchor[1] + sy];
}

/* ------------------------------------------------------------------ frames */

/** The frame a lobby piece shows, or undefined to leave it to iso.ts. `room` is where it stands. */
export function lobbyFrame(f: Furniture, w: WorldState, room: string | null): number | undefined {
  const lobby = w.lobby;
  switch (f.kind) {
    case 'kiosk':
      if (f.rect.w !== 1) return w.kioskBusy ? 1 : 0;
      if (w.kioskBusy) return 1;
      if (isNight(w.hour)) return 2;
      return Math.floor(w.t / 1000) % 2 === 0 ? 0 : 3;
    case 'parcels':
      return Math.min(3, Math.max(0, lobby.helpersOut - 1));
    case 'umbrellaStand':
      return w.weather === 'rain' ? 2 : 1;
    case 'mat':
      return wet(w) ? 1 : 0;
    case 'printer':
      if (w.printBusy) return 1 + (Math.floor(w.t / 700) % 2);
      return since(lobby.printDoneAt, w.t) < 20_000 ? 2 : 0;
    case 'pingpong':
      return lobby.inUse.pingpong ? undefined : 0;
    default:
      return undefined;
  }
}

/** Recolours for a lobby piece: the coats on the rack in their owners' shirt colours, darker when wet. */
export function lobbyDrawOptions(f: Furniture, w: WorldState): DrawOptions {
  if (f.kind !== 'coatrack' || w.coats.length === 0) return {};
  const [a = '#8f8170', b = '#3a6fc0'] = w.coats;
  const damp = wet(w) ? 0.78 : 1;
  const ramp = (hex: string, k: number): string => shade(hex, k * damp);
  return {
    recolor: { h: ramp(a, 1.12), i: ramp(a, 1), j: ramp(a, 0.8), E: ramp(b, 1.12), F: ramp(b, 1), I: ramp(b, 0.8) },
    recolorKey: `coats|${a}|${b}|${damp}`,
  };
}

/** Scale a '#rrggbb' colour's brightness (k > 1 lightens toward white). */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(k >= 1 ? c + (255 - c) * (k - 1) : c * k));
  return `#${ch.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`;
}

/* ------------------------------------------------------------------ overlays */

/** Details drawn over a lobby piece once its sprite is down. */
export function drawLobbyOverlay(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number, w: WorldState, room: string | null): void {
  if (!room || !isLobbyRoom(room)) return;
  switch (f.kind) {
    case 'kiosk':
      return f.rect.w === 1 ? drawKioskSite(ctx, ax, ay, w) : undefined;
    case 'tvStand':
      return drawTestBadge(ctx, ax, ay, w, room);
    case 'arcade':
      return drawArcadeScore(ctx, f, ax, ay, w);
    case 'mail':
      return drawLetters(ctx, ax, ay, w);
    case 'printer':
      return drawCopierLed(ctx, ax, ay, w);
    case 'recycleBins':
      return drawShredder(ctx, ax, ay, w);
    case 'sortingCounter':
      return drawCounterParcels(ctx, ax, ay, w);
    case 'reception':
      return drawBell(ctx, ax, ay, w);
    case 'logoWall':
      return f.rect.w === 3 ? drawTicker(ctx, ax, ay, w) : undefined;
    case 'huddleTable':
      return drawHuddleTraces(ctx, ax, ay, w);
    case 'pingpong':
      return drawPingpongTraces(ctx, f, w);
    case 'sofa':
      return roomTypeNamed(shownPlan(), room) === 'lobby' ? drawSofaTraces(ctx, f, w) : undefined;
    default:
      return;
  }
}

/** A tile point of a piece (dx, dy from its north corner, z px up) on screen. */
const at = (ax: number, ay: number, dx: number, dy: number, z: number): [number, number] => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - z];

function fillFace(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], colour: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(Math.round(x), Math.round(y)) : ctx.lineTo(Math.round(x), Math.round(y))));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const SITE_TINTS = ['#a9d8ff', '#6cc4b2', '#ffd86b', '#f2a37a', '#d9c6ff', '#b9e88a'] as const;
const hostTint = (host: string): string => SITE_TINTS[[...host].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SITE_TINTS.length]!;

/** The kiosk's screen shows the site being browsed, tinted by host, and keeps it for half a minute after. */
function drawKioskSite(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const site = w.lobby.site;
  if (!site || (!w.kioskBusy && since(site.at, w.t) > 30_000)) return;
  const face = (x0: number, x1: number, z0: number, z1: number): [number, number][] => [at(ax, ay, x0, 0.62, z0), at(ax, ay, x1, 0.62, z0), at(ax, ay, x1, 0.62, z1), at(ax, ay, x0, 0.62, z1)];
  fillFace(ctx, face(0.36, 0.64, 19, 26), hostTint(site.host), 0.75);
  fillFace(ctx, face(0.36, 0.64, 26, 28), '#eef1f4', 0.9);
}

/** The lounge TV shows the last test run: a green tick or a red cross, for ten minutes, while it is on. */
function drawTestBadge(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState, room: string): void {
  const test = w.lobby.lastTest;
  if (roomTypeNamed(shownPlan(), room) !== 'lounge' || !test || since(test.at, w.t) > 600_000 || !w.occupied.has(room)) return;
  const [cx, cy] = [ax + 8, ay - 12];
  const mark = test.ok ? ['......#', '.....#.', '#...#..', '.#.#...', '..#....'] : ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
  ctx.fillStyle = '#1d2b3a';
  ctx.fillRect(cx - 5, cy - 4, 11, 9);
  mark.forEach((row, y) => [...row].forEach((c, x) => c === '#' && dot(ctx, cx - 3 + x, cy - 2 + y, test.ok ? '#55d68a' : '#e05d5d')));
}

/** The arcades: the left one shows the day's best clean streak (flashing on a new record), the right one the current run. */
function drawArcadeScore(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number, w: WorldState): void {
  const { best, streak, recordAt } = w.lobby;
  const left = !shownPlan().furniture.some((g) => g.kind === 'arcade' && g.rect.y === f.rect.y && g.rect.x < f.rect.x);
  const n = left ? best : streak;
  if (n <= 0) return;
  const flash = left && since(recordAt, w.t) < 3_000 && Math.floor(w.t / 250) % 2 === 0;
  const px = spritePx(ax, ay, [16, 40]);
  const text = String(Math.min(99, n));
  for (const [x, y] of tinyStepped(text, 1)) dot(ctx, ...px(10 + x, 20 + y), flash ? '#ffd86b' : '#7ef0c9');
}

/** The pigeonholes: a tab in each lead's shirt colour on their cubby, and a letter in it while one waits. */
function drawLetters(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const px = spritePx(ax, ay, [16, 33]);
  w.lobby.cubbies.forEach((lead, i) => {
    const [col, row] = [i % 4, Math.floor(i / 4)];
    const [cx, cy] = [8 + col * 6, 10 + col * 3 + row * 7];
    const shirt = w.lobby.shirts.get(lead) ?? '#bfb09a';
    dot(ctx, ...px(cx, cy - 1), shirt);
    dot(ctx, ...px(cx + 1, cy - 1), shirt);
    if ((w.lobby.letters.get(lead) ?? 0) === 0) return;
    for (const [x, y] of [[1, 1], [2, 1], [3, 2], [1, 2], [2, 2], [3, 3]] as const) dot(ctx, ...px(cx + x, cy + y), y === 1 ? '#fbf6ee' : '#efe6d6');
  });
}

/** The copier: its LED blinks while idle, glows red with a crumpled sheet in the tray when a print failed. */
function drawCopierLed(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const px = spritePx(ax, ay, [16, 20]);
  const jammed = since(w.lobby.jamAt, w.t) < 12_000;
  if (jammed) {
    dot(ctx, ...px(31, 15), '#e05d5d');
    dot(ctx, ...px(32, 15), '#e05d5d');
    for (const [x, y, c] of [[5, 15, '#fbf6ee'], [6, 14, '#fbf6ee'], [7, 15, '#ddd0bb'], [6, 16, '#efe6d6'], [8, 16, '#fbf6ee'], [7, 13, '#ddd0bb']] as const) dot(ctx, ...px(x, y), c);
    return;
  }
  if (!w.printBusy && Math.floor(w.t / 1000) % 2 === 1) {
    dot(ctx, ...px(31, 15), '#444d59');
    dot(ctx, ...px(32, 15), '#444d59');
  }
}

/** The grey shred bin: paper peeks from its slot once anything was refused today; flecks fly as a sheet goes in. */
function drawShredder(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const { shredded, shredAt } = w.lobby;
  if (shredded === 0) return;
  const px = spritePx(ax, ay, [16, 18]);
  for (let i = 0; i < Math.min(3, shredded); i++) dot(ctx, ...px(17 + i, 11), '#fbf6ee');
  const age = since(shredAt, w.t);
  if (age > 1_500) return;
  const rise = Math.floor(age / 150);
  for (const [x, y] of [[16, 9], [19, 8], [21, 9], [18, 7]] as const) dot(ctx, ...px(x + ((x + rise) % 2), y - rise), '#fbf6ee');
}

/** Counter top of the mail room's sorting counter (0.95 m). */
const COUNTER_TOP = 19;

/** Parcels waiting on the sorting counter, not the floor (FRONT-05): the pile grows as helpers are sent out. */
function drawCounterParcels(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const n = w.lobby.helpersOut - 1;
  if (n < 1 || !hasSprite('iso-parcels-pile')) return;
  drawSprite(ctx, 'iso-parcels-pile', ax, ay - COUNTER_TOP, { frame: Math.min(2, n - 1) });
}

/** The reception bell: a ring of sparkle round it for a moment when the user writes. */
function drawBell(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const age = since(w.lobby.bellAt, w.t);
  if (age > 900) return;
  const px = spritePx(ax, ay, [16, 20]);
  const r = 2 + Math.floor(age / 300);
  for (const [dx, dy] of [[0, -1], [1, -1], [-1, -1], [1.4, 0], [-1.4, 0]] as const) dot(ctx, ...px(14 + dx * r, 4 + dy * r), '#ffd86b');
}

/** The logo wall's ticker: today's session titles scroll along the plinth strip in warm LEDs. */
function drawTicker(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const titles = w.lobby.titles;
  if (titles.length === 0) return;
  const text = titles.map((t) => t.toUpperCase()).join('  -  ');
  const [x0, y0] = at(ax, ay, 0.22, 0.65, 8);
  const span = Math.round(2.56 * 16);
  const loop = tinyWidth(text) + span;
  const shift = span - (Math.floor(w.t / 90) % loop);
  ctx.save();
  ctx.globalAlpha = isNight(w.hour) ? 1 : 0.85;
  for (const [x, y] of tinyPixels(text)) {
    const u = x + shift;
    if (u < 0 || u >= span) continue;
    // Each glyph stays square and steps down the sloping strip from where it starts (tiny-font).
    const start = Math.max(0, Math.floor(x / TINY_ADVANCE) * TINY_ADVANCE + shift);
    dot(ctx, x0 + u, y0 + y + Math.floor(start / 2), '#ffcf73');
  }
  ctx.restore();
}

/** The huddle table: a notepad open while people sit there, two cups left for a while after. */
function drawHuddleTraces(ctx: CanvasRenderingContext2D, ax: number, ay: number, w: WorldState): void {
  const px = spritePx(ax, ay, [16, 21]);
  const left = w.lobby.left.pod;
  if (w.lobby.inUse.pod) {
    for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) dot(ctx, ...px(19 + x, 15 + y + Math.floor(x / 2)), '#fbf6ee');
    return;
  }
  if (since(left, w.t) > 90_000) return;
  for (const [x, y] of [[10, 12], [21, 14]] as const) {
    dot(ctx, ...px(x, y), '#cfd6de');
    dot(ctx, ...px(x + 1, y), '#cfd6de');
    dot(ctx, ...px(x, y + 1), '#a3aebb');
    dot(ctx, ...px(x + 1, y + 1), '#a3aebb');
    dot(ctx, ...px(x, y - 1), '#2a2233');
  }
}

/** After a rally: a paddle on the floor by the far end and the ball under the table, for a minute. */
function drawPingpongTraces(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  if (since(w.lobby.left.pingpong, w.t) > 60_000) return;
  const [px, py] = isoPoint(f.rect.x + f.rect.w + 0.35, f.rect.y + f.rect.h - 0.4);
  for (const [x, y, c] of [[0, 0, '#d8693c'], [1, 0, '#d8693c'], [-1, 0, '#a84a2a'], [0, 1, '#a84a2a'], [2, 1, '#5e3824']] as const) dot(ctx, px + x, py + y, c);
  const [bx, by] = isoPoint(f.rect.x + 1.2, f.rect.y + f.rect.h - 0.2);
  dot(ctx, bx, by, '#fbf6ee');
}

/** A magazine left open on the waiting sofa's seat for a minute after someone gets up. */
function drawSofaTraces(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  if (since(w.lobby.left.sofa, w.t) > 60_000) return;
  const [sx, sy] = isoPoint(f.rect.x + 0.6, f.rect.y + 1.4);
  for (let x = 0; x < 4; x++) {
    dot(ctx, sx + x, sy - 10 + Math.floor(x / 2), x < 2 ? '#fbf6ee' : '#efe6d6');
    dot(ctx, sx + x, sy - 9 + Math.floor(x / 2), x === 1 ? '#f2a37a' : '#ddd0bb');
  }
}

/* ------------------------------------------------------------------ plants */

/** Plants in the lobby rooms sway a pixel now and then, each on its own clock; the pot stays put. */
export function drawSwayingPlant(ctx: CanvasRenderingContext2D, name: string, ax: number, ay: number, x: number, y: number, t: number): void {
  const h = tileHash(x, y);
  const period = 2000 + (h % 2000);
  const dx = (t + h * 7) % period < period * 0.22 ? (h % 2 === 0 ? 1 : -1) : 0;
  if (dx === 0) {
    drawSprite(ctx, name, ax, ay);
    return;
  }
  const cut = Math.round(ay + 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ax - 64, cut, 128, 64);
  ctx.clip();
  drawSprite(ctx, name, ax, ay);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(ax - 64, cut - 96, 128, 96);
  ctx.clip();
  drawSprite(ctx, name, ax + dx, ay);
  ctx.restore();
}

/* ------------------------------------------------------------------ items */

const door = { near: -Infinity, frame: 0, stepAt: 0 };
/** How long the wings coast after the last person, and how they slow. */
const COAST_MS = 900;

/** The door's frame: turning every 400 ms while someone is in or by it, slowing over a few steps after, then still. */
export function doorFrame(now: number, someoneNear: boolean): number {
  if (someoneNear) door.near = now;
  const quiet = now - door.near;
  if (quiet > COAST_MS && door.frame === 0) return 0;
  const step = quiet <= 0 ? 400 : 400 + quiet * 0.6;
  if (now - door.stepAt >= step) {
    door.frame = (door.frame + 1) % 3;
    door.stepAt = now;
  }
  return door.frame;
}

/** The revolving door in two layers round the people inside it, the drum centred on the facade line. */
export function revolvingDoorItems(entrance: Tile, w: WorldState): Item[] {
  const { x, y } = entrance;
  const by = (px: number, py: number): boolean => px >= x - 0.6 && px <= x + 2.6 && py >= y - 0.9 && py <= y + 1.9;
  const boss = w.bossWalk;
  const near = w.lobby.people.some((p) => by(p.x, p.y)) || (!!boss && by(boss.x / TILE, (boss.y - 6) / TILE));
  const frame = doorFrame(w.t, near);
  const anchor = (): [number, number] => isoPoint(x, y + 0.5);
  return [
    { depth: x + y + 0.5, box: [x, y + 0.45, x + 2, y + 0.5], draw: (ctx) => void drawSprite(ctx, 'iso-revolving-door-back', ...anchor(), { frame }) },
    { depth: x + y + 2.05, box: [x, y + 1.5, x + 2, y + 1.55], draw: (ctx) => void drawSprite(ctx, 'iso-revolving-door-front', ...anchor(), { frame }) },
  ];
}

/** A door mat lies under everyone who crosses it. */
export function matItem(f: Furniture, w: WorldState): Item {
  return matAt(f.rect.x, f.rect.y, w);
}

function matAt(x: number, y: number, w: WorldState): Item {
  return { depth: x + y - 0.9, box: [x, y, x + 2, y + 0.02], draw: (ctx) => void drawSprite(ctx, 'iso-door-mat', ...isoPoint(x, y), { frame: wet(w) ? 1 : 0 }) };
}

/** The entrance mat, on the forecourt in front of the drum: inside, the drum would hide it. Wet prints on a wet day. */
export function entranceMatItem(entrance: Tile, w: WorldState): Item {
  return matAt(entrance.x, entrance.y + 1.65, w);
}

export interface MailSignSpot {
  /** Where the sprite anchors (tile units). */
  readonly x: number;
  readonly y: number;
  /** 'iso-sign-mail' off a back-wall (along x) door, 'iso-sign-mail-x' off a side-wall (along y) door. */
  readonly sprite: 'iso-sign-mail' | 'iso-sign-mail-x';
}

/**
 * Where the mail room's blade sign hangs: off the far jamb of its door, out on the side people come
 * from. The door is read from the plan: on the back wall (the corridor side) before the rotation, on
 * the side wall to the lobby after it.
 */
export function mailSignSpot(plan: FloorPlan): MailSignSpot | undefined {
  const room = firstRoomOfType(plan, 'mail')?.rect;
  if (!room) return undefined;
  const alongY = (x: number) => plan.doorways.filter((d) => d.x === x && d.y >= room.y && d.y < room.y + room.h);
  const side = [room.x + room.w, room.x - 1].map(alongY).find((ds) => ds.length > 0);
  // Off the back jamb of a side door: the front jamb's corner is where the lobby keeps its coat rack.
  if (side) return { x: side[0]!.x + 0.95, y: Math.min(...side.map((d) => d.y)), sprite: 'iso-sign-mail-x' };
  const back = plan.doorways.filter((d) => d.y === room.y - 1 && d.x >= room.x && d.x < room.x + room.w);
  if (back.length > 0) return { x: Math.max(...back.map((d) => d.x)) + 1, y: room.y - 1.6, sprite: 'iso-sign-mail' };
  return undefined;
}

/** The mail room's blade sign, off the jamb of its door (mailSignSpot). */
export function mailSignItems(plan: FloorPlan): Item[] {
  const spot = mailSignSpot(plan);
  if (!spot || !hasSprite(spot.sprite)) return [];
  const { x, y, sprite } = spot;
  const draw = (ctx: CanvasRenderingContext2D): void => void drawSprite(ctx, sprite, ...isoPoint(x, y));
  if (sprite === 'iso-sign-mail') return [{ depth: x + y + 0.6, box: [x, y - 0.4, x + 0.08, y + 1.05], draw }];
  return [{ depth: x + y + 0.6, box: [x - 0.4, y, x + 1.05, y + 0.08], draw }];
}

interface Staff {
  readonly sid: string;
  readonly desk: FurnitureKind;
  readonly palette: PersonPalette;
}

/** The people who keep a desk staffed in office hours: the receptionist, the archive clerk and the mail clerk. */
const STAFF: readonly Staff[] = [
  { sid: 'front-desk-reception', desk: 'reception', palette: { skin: '#c98e68', hair: '#2b2030', shirt: '#6cc4b2', shirtDark: '#3f9a8a', pants: '#2f3557', shoe: '#231d29' } },
  { sid: 'archive-clerk', desk: 'archive', palette: { skin: '#e0b48e', hair: '#8a5a3c', shirt: '#a98bea', shirtDark: '#7458b8', pants: '#444d59', shoe: '#2b313b' } },
  { sid: 'mail-clerk', desk: 'mailDesk', palette: { skin: '#a86a4a', hair: '#2a2233', shirt: '#f2a37a', shirtDark: '#d8693c', pants: '#2f3557', shoe: '#231d29' } },
];
const LOOKS = new Map(STAFF.map((s) => [s.sid, lookFor(s.sid)] as const));

/** The chair behind a staffed desk of `kind` (each desk its own chair: FRONT-07). */
export function staffChair(plan: FloorPlan, kind: FurnitureKind = 'reception'): FloorPlan['furniture'][number] | undefined {
  const desk = plan.furniture.find((f) => f.kind === kind);
  if (!desk) return undefined;
  return plan.furniture.find((f) => f.kind === 'staffChair' && besideDesk(desk.rect, f.rect));
}

/** A one-tile chair touching a desk's long or short side (the desk may be turned any way). */
function besideDesk(d: Rect, c: Rect): boolean {
  const alongX = c.x >= d.x && c.x < d.x + d.w && (c.y === d.y - 1 || c.y === d.y + d.h);
  const alongY = c.y >= d.y && c.y < d.y + d.h && (c.x === d.x - 1 || c.x === d.x + d.w);
  return alongX || alongY;
}

/** The way a staff chair faces: toward the staffed desk beside it ('down' when none is). */
export function staffChairFace(plan: FloorPlan, chair: Rect): Dir {
  const desk = plan.furniture.find((f) => STAFF.some((s) => s.desk === f.kind) && besideDesk(f.rect, chair));
  return desk ? staffFacing(desk.rect, chair) : 'down';
}

/** Which way someone in the chair faces: toward the desk. */
export function staffFacing(desk: Rect, chair: Rect): Dir {
  if (chair.y < desk.y) return 'down';
  if (chair.y >= desk.y + desk.h) return 'up';
  return chair.x < desk.x ? 'right' : 'left';
}

export const receptionChair = (plan: FloorPlan): FloorPlan['furniture'][number] | undefined => staffChair(plan, 'reception');

/** The staff, seated at their desks in office hours (08:00 to 18:00), looking out over the counter. */
export function receptionistItems(plan: FloorPlan, w: WorldState): Item[] {
  if (w.hour < 8 || w.hour >= 18) return [];
  return STAFF.flatMap((s) => {
    const chair = staffChair(plan, s.desk);
    const desk = plan.furniture.find((f) => f.kind === s.desk);
    return chair && desk ? [staffItem(s, chair.rect.x, chair.rect.y, w, staffFacing(desk.rect, chair.rect))] : [];
  });
}

function staffItem(s: Staff, bx: number, by: number, w: WorldState, dir: Dir): Item {
  const who = { sid: s.sid, look: LOOKS.get(s.sid)!, palette: s.palette, x: (bx + 0.5) * TILE, y: (by + 0.5) * TILE + 6 };
  const pose: Pose = {
    dir,
    step: 0,
    seated: true,
    arms: s.desk === 'reception' && since(w.lobby.bellAt, w.t) < 1_200 ? 'raise' : 'type',
    frame: 0,
    headDown: !isNight(w.hour) && Math.floor((w.t + s.sid.length * 1700) / 9000) % 3 === 2,
    lift: 0,
    blink: blinking(s.sid, w.t),
    face: 'neutral',
  };
  return { depth: bx + by + 0.8, box: [bx + 0.1, by + 0.1, bx + 0.9, by + 0.9], draw: (g) => drawIsoPerson(g, who, pose, w.t, () => undefined) };
}

/* ------------------------------------------------------------------ daylight */

/**
 * Sun through the windows of the tall left wall, falling toward +x like every shadow; softer when
 * cloudy, none in rain or at night. Each window (one or two panes on the left wall's bay grid,
 * iso-shell leftWindowAt) throws one patch onto the floor of an indoor room.
 */
export function drawDaylight(ctx: CanvasRenderingContext2D, plan: FloorPlan, w: WorldState, windowAt: (y: number) => boolean): void {
  if (isNight(w.hour) || w.weather === 'rain' || w.weather === 'snow') return;
  const strength = w.weather === 'cloudy' ? 0.05 : 0.11;
  const reach = 2.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let y = WALL_ROWS; y < FRAME.rows; y++) {
    const room = plan.rooms.find((r) => r.rect.x === 1 && y >= r.rect.y && y < r.rect.y + r.rect.h);
    if (!windowAt(y) || windowAt(y - 1) || !room || room.outdoor) continue;
    const len = windowAt(y + 1) ? 2 : 1;
    const pts = [isoPoint(1, y), isoPoint(1, y + len), isoPoint(1 + reach, y + len + 0.5), isoPoint(1 + reach, y + 0.5)];
    fillFace(ctx, pts, '#ffe9a8', strength);
  }
  ctx.restore();
}

export { roomAt };
