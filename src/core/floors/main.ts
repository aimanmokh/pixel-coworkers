import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Furniture, FurnitureKind, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';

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
const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, rect: r(x, y, w, h) });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const col = (x: number, ys: readonly number[], face: Dir): Slot[] => ys.map((y) => slot(x, y, face));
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
  { name: 'Library', rect: r(1, 2, 7, 13), floor: 'iso-floor-carpet-forest', colour: '#4d6857' },
  { name: 'Engineering', rect: r(9, 2, 14, 13), floor: 'iso-floor-carpet-sage', colour: '#95a38e' },
  { name: 'Boss', rect: r(24, 2, 7, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Server room', rect: r(24, 10, 7, 5), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Studio', rect: r(32, 2, 9, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Archive', rect: r(32, 10, 9, 5), floor: 'iso-floor-carpet-forest', colour: '#4d6857' },
  { name: 'Corridor', rect: r(1, 16, 40, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Canteen', rect: r(1, 19, 12, 6), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Game lounge', rect: r(1, 26, 12, 1), more: [r(1, 27, 10, 4)], floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Mail & print', rect: r(14, 23, 4, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Kiosk corner', rect: r(24, 19, 4, 2), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  {
    name: 'Lobby',
    rect: r(14, 19, 14, 3),
    more: [r(19, 22, 9, 4), r(24, 26, 4, 3)],
    floor: 'iso-floor-terrazzo',
    colour: '#ece5d7',
  },
  { name: 'Boardroom', rect: r(29, 19, 12, 7), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Huddle', rect: r(29, 27, 7, 4), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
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

/** Engineering: three columns of cubicles, four rows deep, under the whiteboard wall. */
const DESKS = [4, 7, 10, 13].flatMap((y) =>
  [10, 14, 18].map((x) => ({ rect: r(x, y, 3, 1), seat: slot(x + 1, y + 1, 'up') })),
);

/** Round tables in the boardroom, four chairs a side... */
const BOARD_TABLES: readonly Rect[] = [r(30, 21, 2, 2), r(34, 21, 2, 2), r(38, 21, 2, 2)];
/** The huddle is a round glass pod with a round table for eight. */
const POD: Rect = r(31, 27, 4, 4);
const HUDDLE_TABLE: Rect = r(32, 28, 2, 2);
const CANTEEN_TABLES: readonly Rect[] = [r(2, 22, 3, 1), r(6, 22, 3, 1), r(10, 22, 3, 1)];
const LOUNGE_TABLE: Rect = r(2, 29, 3, 1);
const TERRACE_TABLE: Rect = r(38, 28, 1, 1);

const FURNITURE: readonly Furniture[] = [
  // Library
  f('plant', 1, 2), f('shelf', 3, 2, 5, 1),
  f('cabinet', 1, 7, 1, 5), f('table', 5, 7, 2, 2),
  f('armchair', 4, 12), f('armchair', 6, 12), f('plant', 1, 14),
  // Engineering
  ...DESKS.map((d, i) => ({ kind: 'desk' as const, rect: d.rect, desk: i })),
  f('plant', 9, 2), f('plant', 22, 2), f('cooler', 22, 4),
  // Boss
  f('plant', 24, 2), f('sofa', 25, 2, 3, 1), f('bossChair', 27, 5), f('bossDesk', 26, 6, 3, 1), f('plant', 30, 2), f('dogbed', 30, 7),
  // Server room
  f('terminal', 25, 10, 3, 1), f('rack', 28, 10, 1, 2), f('rack', 29, 10, 1, 2), f('rack', 30, 10, 1, 2),
  // Studio
  f('plant', 32, 2), f('easel', 33, 2, 3, 1), f('easel', 37, 2, 3, 1), f('plant', 40, 2), f('table', 34, 6, 3, 1),
  // Archive
  f('archive', 32, 10, 3, 1), f('archive', 38, 10, 3, 1), f('plant', 32, 14), f('plant', 40, 14),
  // Canteen
  f('vending', 1, 19), f('coffee', 2, 19, 4, 1), f('cooler', 6, 19), f('fridge', 12, 19),
  ...CANTEEN_TABLES.map((t) => ({ kind: 'canteenTable' as const, rect: t })),
  // Game lounge
  f('arcade', 1, 26), f('arcade', 2, 26), f('beanbag', 11, 26), f('beanbag', 12, 26),
  f('pingpong', 7, 27, 3, 2), { kind: 'table' as const, rect: LOUNGE_TABLE }, f('sofa', 6, 30, 3, 1), f('plant', 10, 30),
  // Lobby: coat rack, kiosks, reception, waiting bay
  f('coatrack', 14, 19), f('coatrack', 14, 20), f('coatrack', 14, 21), f('plant', 17, 19),
  f('kiosk', 25, 19, 3, 1), f('reception', 22, 21, 3, 1), f('plant', 22, 25), f('plant', 27, 22),
  f('armchair', 24, 26), f('plant', 27, 26), f('sofa', 24, 28, 3, 1),
  // Mail & print
  f('mail', 14, 23, 2, 1), f('printer', 16, 23, 2, 1), f('table', 15, 26, 2, 2), f('plant', 14, 28),
  // Boardroom, huddle, terrace
  ...BOARD_TABLES.map((t) => ({ kind: 'table' as const, rect: t })),
  f('plant', 29, 19), f('plant', 40, 19),
  { kind: 'pod' as const, rect: POD }, { kind: 'roundTable' as const, rect: HUDDLE_TABLE },
  f('plant', 29, 30), f('plant', 35, 30), f('floorLamp', 35, 27), f('bookstack', 29, 27),
  { kind: 'terraceTable' as const, rect: TERRACE_TABLE }, f('lounger', 40, 27, 1, 2), f('planter', 40, 29),
];

/** Chairs on both long sides of a table: the row behind faces down, the row in front faces up. */
const longSides = (t: Rect): Slot[] => [
  ...row(span(t.x, t.x + t.w - 1), t.y - 1, 'down'),
  ...row(span(t.x, t.x + t.w - 1), t.y + t.h, 'up'),
];
/** All four sides of a table. */
const around = (t: Rect): Slot[] => [
  ...longSides(t),
  ...col(t.x - 1, span(t.y, t.y + t.h - 1), 'right'),
  ...col(t.x + t.w, span(t.y, t.y + t.h - 1), 'left'),
];

const SEATS: readonly Slot[] = [
  ...BOARD_TABLES.flatMap(around), // 24
  ...around(HUDDLE_TABLE), // 8, inside the pod
  ...longSides(LOUNGE_TABLE), // 6
  ...CANTEEN_TABLES.flatMap(longSides), // 18
  ...around(TERRACE_TABLE), // 4
];

/** Standing room: along the boardroom's front glass, then the lobby by the waiting bay. */
const STANDING: readonly Slot[] = [...row(span(29, 40), 25, 'up'), ...row(span(24, 26), 24, 'up')];

export const MAIN: FloorPlan = {
  level: 0,
  name: 'Main',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  furniture: FURNITURE,
  slots: {
    cabinet: col(2, [9, 10, 8, 11, 7], 'left'),
    shelf: row([5, 6, 4, 7, 3], 3, 'up'),
    board: row([15, 14, 16, 13, 17], 2, 'up'),
    boss: row([27, 26, 28], 7, 'up'),
    terminal: row([26, 25, 27], 11, 'up'),
    studio: row([34, 38, 33, 37, 35, 39], 3, 'up'),
    archive: row([33, 39, 32, 38, 34, 40], 11, 'up'),
    coffee: row([3, 4, 2, 5], 20, 'up'),
    coatrack: col(15, [20, 19, 21], 'left'),
    kiosk: row([26, 25, 27], 20, 'up'),
    mail: row([14, 15], 24, 'up'),
    print: row([16, 17], 24, 'up'),
    pingpong: [slot(6, 27, 'right'), slot(10, 28, 'left')],
    arcade: row([1, 2], 27, 'up'),
    snack: CANTEEN_TABLES.flatMap(longSides),
    terrace: around(TERRACE_TABLE),
  },
  desks: DESKS,
  seats: SEATS,
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(25, 0, 4, 2), r(34, 0, 5, 2)],
  entrance: { x: 20, y: 25 },
};
