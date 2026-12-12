import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';
import type { PieceKind, PlacedPiece } from '../pieces';
import { planFromPieces, type FloorShell } from '../plan-derive';

/**
 * The Main floor: Bullpen's one and only storey, street level. Interior tiles x 1..40, y 2..28
 * (COLS 42, ROWS 33); a paved forecourt runs from the glazed front (y 28) to the pavement.
 *
 * One plain rectangle with one deliberate move: the open-air terrace carved out of the quiet
 * back-right corner, off the canteen. A two-wide corridor (y 15..16) is the spine; every room has
 * one door frame onto it, the lobby or (for the archive) the library it serves.
 *
 *   y 2..13   Engineering (server room inside its corner) | Library | Archive / Boss | Canteen + Terrace
 *   y 15..16  corridor
 *   y 18..28  Game lounge | Mail & print / Lobby (glazed storefront, revolving door, huddle pod) | Boardroom / Studio
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

const OUTLINE: readonly Rect[] = [r(1, 2, 40, 27)];

/** First match wins when a tile is painted, so rooms carved out of others come first. */
const ROOMS: readonly Room[] = [
  { name: 'Terrace', rect: r(37, 2, 4, 5), outdoor: true, floor: 'iso-floor-deck', colour: '#b08a5e' },
  { name: 'Server room', rect: r(13, 9, 4, 5), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Engineering', rect: r(1, 2, 16, 12), floor: 'iso-floor-carpet-sage', colour: '#bdcca5' },
  { name: 'Library', rect: r(18, 2, 6, 12), floor: 'iso-floor-carpet-forest', colour: '#5f8a7f' },
  { name: 'Archive', rect: r(25, 2, 5, 6), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Boss', rect: r(25, 9, 5, 5), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Canteen', rect: r(31, 2, 10, 12), floor: 'iso-floor-terrazzo', colour: '#efe6d6' },
  { name: 'Corridor', rect: r(1, 15, 40, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Game lounge', rect: r(1, 18, 11, 11), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Mail & print', rect: r(13, 18, 6, 4), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Boardroom', rect: r(29, 18, 12, 6), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Studio', rect: r(29, 25, 12, 4), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Lobby', rect: r(13, 18, 15, 11), floor: 'iso-floor-terrazzo', colour: '#efe6d6' },
];

const WALL_RUNS: readonly WallRun[] = [
  // Back block: walls run full height between rooms, so no wall ends in mid-air
  run(17, 2, 12, 'y', 'wall'), // engineering | library
  run(12, 8, 5, 'x', 'wall'), // engineering | server room, top
  run(12, 9, 5, 'y', 'wall'), // engineering | server room, side
  run(24, 2, 12, 'y', 'wall'), // library | archive + boss
  run(25, 8, 5, 'x', 'wall'), // archive | boss
  run(30, 2, 12, 'y', 'wall'), // archive + boss | canteen
  run(36, 2, 5, 'y', 'wall'), // canteen kitchen | terrace
  run(36, 7, 4, 'x', 'glass'), // canteen | terrace, glazed
  run(40, 7, 1, 'x', 'wall'), // ...ending on a solid pier where it meets the outer wall
  run(1, 14, 40, 'x', 'wall'), // back block | corridor
  // Front block
  run(1, 17, 40, 'x', 'wall'), // corridor | front rooms
  run(12, 18, 11, 'y', 'wall'), // game lounge | lobby
  run(13, 22, 7, 'x', 'wall'), // mail & print | lobby
  run(19, 18, 4, 'y', 'wall'), // mail & print | lobby, side
  run(28, 18, 6, 'y', 'frosted'), // lobby | boardroom: frosted glass
  run(28, 24, 5, 'y', 'wall'), // lobby | studio
  run(29, 24, 12, 'x', 'wall'), // boardroom | studio
];

/** One door frame per room (two tiles wide), facing the spine or the lobby. */
const DOORWAYS: readonly Tile[] = ([
  [8, 14], [9, 14], // engineering
  [12, 13], // engineering -> server room: one secure door
  [17, 7], [17, 8], // engineering <-> library, so the books are a short walk from the desks
  [20, 14], [21, 14], // library
  [24, 3], [24, 4], // library -> archive
  [27, 14], [28, 14], // boss, facing the desk
  [34, 14], [35, 14], // canteen
  [38, 7], [39, 7], // canteen -> terrace
  [5, 17], [6, 17], // game lounge
  [15, 17], [16, 17], // mail & print
  [20, 17], [21, 17], // lobby
  [28, 22], [28, 23], // lobby -> boardroom
  [28, 26], [28, 27], // lobby -> studio
] as const).map(([x, y]) => ({ x, y }));

/** A piece at (x, y) in its default size, or w x h. */
const p = (kind: PieceKind, x: number, y: number, more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x, y, ...more });
const sized = (kind: PieceKind, x: number, y: number, w: number, h: number, chairs = false): PlacedPiece => p(kind, x, y, { w, h, ...(chairs ? { chairs } : {}) });

/** A back-to-back pod of four desks: two facing the camera behind, two facing away in front. */
const pod = (x: number, y: number): PlacedPiece[] => [p('deskBack', x, y), p('deskBack', x + 3, y), p('desk', x, y + 1), p('desk', x + 3, y + 1)];

/**
 * Engineering: three pods of four back-to-back desks, perpendicular to the left-wall windows, with
 * a two-tile main aisle (x 10..11) from the door to the back pods, the planning spot under the
 * whiteboard wall, the water cooler in the window corner, file cabinets, lockers, a plant and the bins
 * on the left wall, the lead's standing terminal at the end of the front pod and a server room in the corner.
 */
const ENGINEERING: readonly PlacedPiece[] = [
  ...pod(3, 4), ...pod(10, 4), ...pod(3, 9),
  p('whiteboard', 5, 2), p('cooler', 2, 2), sized('cabinet', 1, 3, 1, 4), sized('lockers', 1, 7, 1, 4), p('plant', 1, 11), p('recycleBins', 1, 13),
  p('terminal', 9, 9),
  // Server room: four racks in a row with an aisle front and back, a cooling cabinet, no desk
  p('rack', 13, 10), p('rack', 14, 10), p('rack', 15, 10), p('rack', 16, 10), p('coolingCabinet', 16, 13),
];

/**
 * The furniture, in the default arrangement. Order matters only for ties: desks are numbered in
 * this order, and hire seats fill meeting rooms before the library, canteen and terrace.
 */
export const DEFAULT_PIECES: readonly PlacedPiece[] = [
  ...ENGINEERING,
  // Library: wall of books, two more bookcases flanking the door to Engineering, two lamp-lit study
  // desks, and a reading nook clear of the door: two armchairs facing the coffee table, a third
  // turned to it, a reading lamp and a stack of books; nothing low on x 23 or y 13 (behind the walls)
  p('shelf', 18, 2), sized('bookcase', 18, 4, 1, 3), sized('bookcase', 18, 9, 1, 3), p('plant', 23, 2),
  p('studyDesk', 21, 4), p('studyDesk', 21, 7),
  p('rug', 19, 10), p('floorLamp', 19, 10), p('armchair', 20, 10), p('armchair', 21, 10), p('coffeeTable', 20, 11), p('armchair', 19, 11),
  p('bookstack', 19, 8),
  // Archive: two filing rows end-on to the camera with an aisle either side (x 25 from the library
  // door, x 27 behind the clerk, x 29 by the wall), and the staffed check-out desk across their ends
  sized('archiveRow', 26, 2, 1, 4), sized('archiveRow', 28, 2, 1, 4), p('archive', 26, 6),
  // Boss: the desk centred in the room facing the door, the credenza behind, a reading lamp and
  // the dog's bed on the left, two visitor chairs facing the desk on a rug; nothing low on x 29 or y 13 (behind the walls)
  p('credenza', 26, 9), p('bossDesk', 26, 11), p('plant', 25, 9), p('floorLamp', 25, 11), p('dogbed', 25, 12), p('rug', 26, 12),
  // Canteen: the kitchen run in the back corner, its far end kept clear of the terrace wall (the pergola's
  // beams stand in front of that corner on screen); the fridge, the water cooler and the snack machine (its
  // glass front on open floor) lined up on the side wall with the low bins beyond, all clear of the walk from
  // the door to the counter; three café tables for four
  p('coffee', 31, 2), p('fridge', 31, 4), p('cooler', 31, 5), p('vending', 31, 6), p('recycleBins', 31, 8),
  p('canteenTable', 32, 8), p('canteenTable', 32, 12), p('canteenTable', 37, 10),
  // Terrace: the pergola over the front half, off the kitchen wall, with a bistro set in its shade and a
  // second set behind it (no parasol beside the pergola), a planter in each back corner
  p('pergola', 37, 4), p('bistroTable', 38, 5), p('bistroTable', 38, 3), p('planter', 40, 2), p('planter', 37, 2),
  // Game lounge: arcades on the back wall, a sofa facing the TV, ping-pong with room at both ends
  p('arcade', 8, 18), p('arcade', 9, 18), p('tvStand', 2, 18), p('rug', 2, 20), p('coffeeTable', 2, 20), p('sofaBack', 2, 22),
  // Bean bags a tile apart behind the ping-pong table, facing the rally, clear of the sofa; plants in the back corners, clear of the sill
  sized('pingpong', 5, 25, 3, 2), p('beanbag', 6, 23), p('beanbag', 8, 23), p('plant', 1, 18), p('plant', 11, 18),
  // Mail & print: pigeonholes and copier with a tile clear, a sorting counter, parcels and bins
  // (parcels and bins on the counter's row: the row behind the front wall is hidden by it)
  p('mail', 13, 18), p('printer', 17, 18), p('sortingCounter', 15, 20), p('parcels', 13, 20), p('recycleBins', 18, 20),
  // Lobby: reception facing the door with the logo wall centred behind it and the two check-in totems
  // beside the logo wall, against the back wall; a clear walk (x 21) from the corridor door to the revolving
  // door and a clear floor from the door to the pod, boardroom and studio (the walkways); the waiting sofa
  // facing reception across its table and rug; a lamp and the coat rack in the corner by the window,
  // umbrellas by the door and a bin beside it. The mat lies outside, where it shows (iso-lobby).
  sized('logoWall', 18, 23, 3, 1), p('reception', 18, 25), p('kiosk', 16, 23), p('kiosk', 17, 23),
  sized('sofa', 13, 23, 1, 3), sized('rug', 14, 23, 2, 3), sized('coffeeTable', 15, 23, 1, 3), p('floorLamp', 13, 26),
  p('coatrack', 13, 27), p('umbrellaStand', 22, 28), p('bin', 17, 28),
  p('plant', 14, 28), p('plant', 27, 28), p('plant', 27, 18),
  // Boardroom: one long table for twelve, the screen on the short wall, a credenza
  sized('tvStand', 29, 20, 1, 2), sized('table', 32, 20, 6, 2, true), p('credenza', 38, 18), p('plant', 29, 18),
  // Huddle: a round glass pod with its door to the lobby, four seats round a small table
  sized('pod', 22, 18, 5, 5), p('huddleTable', 24, 20),
  // Studio: the board on the solid wall over a rug, a table for six, the material shelf on the back wall with
  // its front clear, the drawing desk by the window to one side of it, a plant on the corner pier
  p('rug', 31, 26), p('easel', 30, 25), sized('table', 33, 26, 3, 1, true), p('materialShelf', 38, 25), p('drawingDesk', 38, 28), p('plant', 29, 28),
];

/**
 * Standing room when every chair is taken, spread out (UI-20): no two side by side, none next to a
 * station or the front door, so a full office never lines up shoulder to shoulder at reception.
 */
const STANDING: readonly Slot[] = [...row([24, 26], 28, 'up'), ...row([36, 39], 13, 'up'), slot(3, 27, 'up')];

/** Windows in the tall back wall: one bay of Engineering beside the whiteboard wall, one in the Library between the bookshelf and the plant. */
const WINDOWS: readonly Rect[] = [r(2, 0, 2, 2), r(22, 0, 1, 2)];

/**
 * The main walking lines: in the lobby from the revolving door up to the corridor door and across to
 * the pod, boardroom and studio doors; in the canteen from its door to the counter and to the terrace.
 */
const WALKWAYS: readonly Rect[] = [r(21, 18, 1, 10), r(22, 23, 6, 5), r(34, 3, 2, 11), r(39, 8, 2, 6)];

/** The fixed building: everything but the furniture. */
export const MAIN_SHELL: FloorShell = {
  level: 0,
  name: 'Main',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  standing: STANDING,
  windows: WINDOWS,
  entrance: { x: 20, y: 28 },
  walkways: WALKWAYS,
};

export const MAIN: FloorPlan = planFromPieces(MAIN_SHELL, DEFAULT_PIECES);
