import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';
import type { PieceKind, PlacedPiece } from '../pieces';
import { planFromPieces, type FloorShell } from '../plan-derive';

/**
 * The Main floor: Bullpen's one and only storey, street level. Interior tiles
 * x 1..40, y 2..31 (COLS 42, ROWS 33).
 *
 * The back half (y 2..14) is the work block: the library on the left, the
 * engineering bullpen under the whiteboard wall, the glass boss office over the
 * server room, and the studio over the archive on the right. A two-wide
 * corridor (y 16..17) is the circulation spine, end to end.
 *
 * The front half breaks into wings along the street: the canteen and the game
 * lounge wing on the left (deepest), the lobby with a recessed entrance plaza
 * flanked by the mail & print bay and the waiting bay, then the glass
 * boardroom, the huddle wing and an open-air terrace tucked in the front-right
 * corner notch.
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

/**
 * Footprint. The back edge is straight (y 2) for the windows and the
 * whiteboard wall; the street front steps in and out: lounge wing (y 30),
 * a notch, the mail bay (y 28), the entrance plaza (cut back to y 25), the
 * waiting bay (y 28), the huddle wing (y 30) and the terrace (y 29).
 */
const OUTLINE: readonly Rect[] = [
  r(1, 2, 40, 16), // work block + corridor, y 2..17
  r(1, 18, 13, 9), // canteen + lounge, y 18..26
  r(1, 27, 10, 4), // game lounge wing, y 27..30
  r(14, 18, 14, 8), // lobby, y 18..25
  r(14, 26, 4, 3), // mail & print bay, y 26..28
  r(24, 26, 4, 3), // waiting bay, y 26..28
  r(28, 18, 13, 9), // boardroom block, y 18..26
  r(28, 27, 8, 4), // huddle wing, y 27..30
  r(36, 27, 5, 3), // terrace, y 27..29
];

/** First match wins when a tile is painted, so the corners inside the lobby come first. */
const ROOMS: readonly Room[] = [
  { name: 'Library', rect: r(1, 2, 7, 13), floor: 'iso-floor-carpet-forest', colour: '#5f8a7f' },
  { name: 'Engineering', rect: r(9, 2, 14, 13), floor: 'iso-floor-carpet-sage', colour: '#bdcca5' },
  { name: 'Boss', rect: r(24, 2, 7, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Server room', rect: r(24, 10, 7, 5), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Studio', rect: r(32, 2, 9, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Archive', rect: r(32, 10, 9, 5), floor: 'iso-floor-carpet-forest', colour: '#5f8a7f' },
  { name: 'Corridor', rect: r(1, 16, 40, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Canteen', rect: r(1, 19, 12, 6), floor: 'iso-floor-terrazzo', colour: '#efe6d6' },
  { name: 'Game lounge', rect: r(1, 26, 12, 1), more: [r(1, 27, 10, 4)], floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Mail & print', rect: r(14, 23, 4, 6), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Kiosk corner', rect: r(24, 19, 4, 2), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  {
    name: 'Lobby',
    rect: r(14, 19, 14, 3),
    more: [r(19, 22, 9, 4), r(24, 26, 4, 3)],
    floor: 'iso-floor-terrazzo',
    colour: '#efe6d6',
  },
  { name: 'Boardroom', rect: r(29, 19, 12, 7), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Huddle', rect: r(29, 27, 7, 4), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Terrace', rect: r(37, 27, 4, 3), outdoor: true, floor: 'iso-floor-deck', colour: '#b08a5e' },
];

const WALL_RUNS: readonly WallRun[] = [
  // Work block
  run(8, 2, 13, 'y', 'wall'), // library | engineering
  run(23, 2, 7, 'y', 'glass'), // engineering | boss
  run(23, 9, 6, 'y', 'wall'), // engineering | server room
  run(24, 9, 7, 'x', 'wall'), // boss | server room
  run(31, 2, 13, 'y', 'wall'), // boss + server | studio + archive
  run(32, 9, 9, 'x', 'wall'), // studio | archive
  run(1, 15, 40, 'x', 'wall'), // work block front, onto the corridor
  // Front block
  run(1, 18, 27, 'x', 'wall'), // corridor | canteen + lobby
  run(28, 18, 13, 'x', 'glass'), // corridor | boardroom
  run(13, 19, 8, 'y', 'wall'), // canteen + lounge | lobby
  run(1, 25, 12, 'x', 'wall'), // canteen | game lounge
  run(14, 22, 4, 'x', 'wall'), // mail & print, back
  run(18, 22, 4, 'y', 'wall'), // mail & print | lobby
  run(28, 19, 7, 'y', 'glass'), // lobby | boardroom
  run(28, 26, 13, 'x', 'glass'), // boardroom | huddle + terrace
  run(28, 27, 4, 'y', 'glass'), // waiting bay | huddle
  run(36, 27, 3, 'y', 'glass'), // huddle | terrace
];

const DOORWAYS: readonly Tile[] = ([
  [8, 5], [8, 6], [8, 12], [8, 13], // library <-> engineering
  [23, 6], [23, 7], // engineering -> boss
  [23, 10], [23, 11], // engineering -> server room
  [36, 9], [37, 9], // archive -> studio
  [4, 15], [5, 15], [21, 15], [22, 15], [27, 15], [28, 15], [36, 15], [37, 15], // onto the corridor
  [7, 18], [8, 18], // corridor -> canteen
  [18, 18], [19, 18], [20, 18], [21, 18], [22, 18], [23, 18], // corridor -> lobby, a wide mouth
  [33, 18], [34, 18], // corridor -> boardroom
  [5, 25], [6, 25], // canteen -> game lounge
  [18, 24], [18, 25], // lobby -> mail & print
  [28, 23], [28, 24], // lobby -> boardroom
  [28, 27], [28, 28], // waiting bay -> huddle
  [36, 27], [36, 28], // huddle -> terrace
] as const).map(([x, y]) => ({ x, y }));

/** A piece at (x, y) in its default size, or w x h. */
const p = (kind: PieceKind, x: number, y: number, more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x, y, ...more });
const sized = (kind: PieceKind, x: number, y: number, w: number, h: number, chairs = false): PlacedPiece => p(kind, x, y, { w, h, ...(chairs ? { chairs } : {}) });

/** Engineering: three columns of cubicles, four rows deep, under the whiteboard wall. */
const DESKS: readonly PlacedPiece[] = [4, 7, 10, 13].flatMap((y) => [10, 14, 18].map((x) => p('desk', x, y)));

/**
 * The furniture, in the default arrangement. Order matters only for ties: desks are numbered in
 * this order, and the meeting tables (with chairs) put out their hire seats before the canteen.
 */
export const DEFAULT_PIECES: readonly PlacedPiece[] = [
  // Library
  p('plant', 1, 2), p('shelf', 3, 2), p('cabinet', 1, 7),
  p('armchair', 4, 12), p('armchair', 6, 12), p('plant', 1, 14),
  // Engineering
  ...DESKS, p('whiteboard', 13, 2),
  p('plant', 9, 2), p('plant', 22, 2), p('cooler', 22, 4),
  // Aisle ends, so the grid of desks has edges: plants on both sides, a book stack and a lamp
  p('plant', 9, 9), p('plant', 22, 9), p('bookstack', 22, 13), p('floorLamp', 9, 3),
  // Boss
  p('plant', 24, 2), p('sofa', 25, 2), p('bossDesk', 26, 6), p('plant', 30, 2), p('dogbed', 29, 4),
  // Server room
  p('terminal', 25, 10), p('rack', 28, 10), p('rack', 29, 10), p('rack', 30, 10),
  // Studio
  p('plant', 32, 2), p('easel', 33, 2), p('easel', 37, 2), p('plant', 40, 2),
  // Archive
  p('archive', 32, 10), p('archive', 38, 10), p('plant', 32, 14), p('plant', 40, 14),
  // Canteen
  p('vending', 1, 19), p('coffee', 2, 19), p('cooler', 6, 19), p('fridge', 9, 19),
  p('canteenTable', 2, 22), p('canteenTable', 6, 22), p('canteenTable', 10, 22),
  // Game lounge
  p('arcade', 1, 26), p('arcade', 2, 26), p('beanbag', 11, 26), p('beanbag', 12, 26),
  p('pingpong', 7, 27), p('sofa', 6, 30), p('plant', 10, 30),
  // Lobby: coat rack, kiosks, reception, waiting bay
  p('coatrack', 14, 19), p('coatrack', 14, 20), p('coatrack', 14, 21), p('plant', 17, 19),
  p('kiosk', 25, 19), p('reception', 22, 21), p('plant', 22, 25), p('plant', 27, 22),
  p('armchair', 24, 26), p('plant', 27, 26), p('sofa', 24, 28),
  // Mail & print
  p('mail', 14, 23), p('printer', 16, 23), sized('table', 15, 26, 2, 2), p('plant', 14, 28),
  // Boardroom: round tables, four chairs a side
  sized('table', 30, 21, 2, 2, true), sized('table', 34, 21, 2, 2, true), sized('table', 38, 21, 2, 2, true),
  p('plant', 29, 19), p('plant', 40, 19),
  // Huddle: a round glass pod with a round table for eight
  p('pod', 31, 27), p('roundTable', 32, 28, { chairs: true }),
  p('plant', 29, 30), p('plant', 35, 30), p('floorLamp', 35, 27), p('bookstack', 29, 27),
  // After the meeting rooms: the lounge table seats six, the library and studio tables (so they are
  // not chairless islands) four and six, the terrace table four
  sized('table', 2, 29, 3, 1, true), sized('table', 5, 7, 2, 2, true), sized('table', 34, 6, 3, 1, true),
  p('terraceTable', 38, 28), p('lounger', 40, 27), p('planter', 40, 29),
];

/** Standing room: along the boardroom's front glass, then the lobby by the waiting bay. */
const STANDING: readonly Slot[] = [...row(span(29, 40), 25, 'up'), ...row(span(24, 26), 24, 'up')];

/** The fixed building: everything but the furniture. */
export const MAIN_SHELL: FloorShell = {
  level: 0,
  name: 'Main',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(25, 0, 4, 2), r(34, 0, 5, 2)],
  entrance: { x: 20, y: 25 },
};

export const MAIN: FloorPlan = planFromPieces(MAIN_SHELL, DEFAULT_PIECES);
