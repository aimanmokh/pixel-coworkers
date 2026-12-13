import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';
import type { PieceKind, PlacedPiece } from '../pieces';
import { planFromPieces, type FloorShell } from '../plan-derive';

/**
 * The Main floor: Bullpen's one and only storey, street level, with its short side to the street.
 * Interior tiles x 1..28, y 2..43 (COLS 30, ROWS 48); a paved forecourt runs from the glazed front
 * (y 43) to the pavement, and the revolving door (x 14..15) is centred on that front.
 *
 * A two-wide spine (x 14..15) runs from the lobby straight to the back wall, where a window ends
 * it; every room has one door frame onto it, onto the lobby or (for the archive) onto the library
 * it serves. The open-air terrace is carved out of the quiet back-right corner, off the canteen.
 *
 *   left wing  (x 1..12), back to front: Archive | Boss (y 2..8), Library (y 10..16),
 *              Engineering (y 18..32, the server room in its back corner by the spine)
 *   right wing (x 17..28), back to front: Canteen + Terrace (y 2..15), Studio (y 17..23), Boardroom (y 25..32)
 *   front band (y 34..43): Mail & print | Lobby (revolving door, reception on the door axis, huddle pod, kiosks) | Game lounge
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

const OUTLINE: readonly Rect[] = [r(1, 2, 28, 42)];

/** First match wins when a tile is painted, so rooms carved out of others come first. */
const ROOMS: readonly Room[] = [
  { name: 'Terrace', rect: r(23, 2, 6, 6), outdoor: true, floor: 'iso-floor-deck', colour: '#b08a5e' },
  { name: 'Server room', rect: r(9, 18, 4, 4), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Archive', rect: r(1, 2, 5, 7), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Boss', rect: r(7, 2, 6, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Library', rect: r(1, 10, 12, 7), floor: 'iso-floor-carpet-forest', colour: '#5f8a7f' },
  { name: 'Engineering', rect: r(1, 18, 12, 15), floor: 'iso-floor-carpet-sage', colour: '#bdcca5' },
  { name: 'Corridor', rect: r(14, 2, 2, 32), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Canteen', rect: r(17, 2, 12, 14), floor: 'iso-floor-terrazzo', colour: '#efe6d6' },
  { name: 'Studio', rect: r(17, 17, 12, 7), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Boardroom', rect: r(17, 25, 12, 8), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
  { name: 'Mail & print', rect: r(1, 34, 6, 10), floor: 'iso-floor-vinyl', colour: '#eef1f4' },
  { name: 'Lobby', rect: r(8, 34, 14, 10), floor: 'iso-floor-terrazzo', colour: '#efe6d6' },
  { name: 'Game lounge', rect: r(23, 34, 6, 10), floor: 'iso-floor-carpet-warm', colour: '#ddd0bb' },
];

const WALL_RUNS: readonly WallRun[] = [
  // The spine's two walls, from the back wall to the front band (its mouth opens into the lobby)
  run(13, 2, 31, 'y', 'wall'),
  run(16, 2, 31, 'y', 'wall'),
  // Left wing: walls run wall to wall, so none ends in mid-air
  run(6, 2, 7, 'y', 'wall'), // archive | boss
  run(1, 9, 12, 'x', 'wall'), // archive + boss | library
  run(1, 17, 12, 'x', 'wall'), // library | engineering
  run(8, 18, 4, 'y', 'wall'), // engineering | server room, side
  run(8, 22, 5, 'x', 'wall'), // engineering | server room, front
  // Right wing
  run(22, 2, 6, 'y', 'wall'), // canteen kitchen | terrace
  run(22, 8, 6, 'x', 'glass'), // canteen | terrace, glazed
  run(28, 8, 1, 'x', 'wall'), // ...ending on a solid pier where it meets the outer wall
  run(17, 16, 12, 'x', 'wall'), // canteen | studio
  run(17, 24, 12, 'x', 'wall'), // studio | boardroom
  // The front band
  run(1, 33, 13, 'x', 'wall'), // engineering | mail & print, lobby
  run(16, 33, 6, 'x', 'frosted'), // boardroom | lobby: frosted glass
  run(22, 33, 7, 'x', 'wall'), // boardroom | game lounge
  run(7, 34, 10, 'y', 'wall'), // mail & print | lobby
  run(22, 34, 10, 'y', 'wall'), // lobby | game lounge
];

/** One door frame per room (two tiles wide), onto the spine or the lobby. */
const DOORWAYS: readonly Tile[] = ([
  [13, 5], [13, 6], // boss, beside the desk
  [2, 9], [3, 9], // library -> archive
  [13, 12], [13, 13], // library, by the reading nook
  [1, 17], [2, 17], // engineering <-> library, so the books are a short walk from the desks
  [13, 25], [13, 26], // engineering
  [8, 21], // engineering -> server room: one secure door
  [16, 12], [16, 13], // canteen
  [24, 8], [25, 8], // canteen -> terrace
  [16, 20], [16, 21], // studio
  [16, 25], [16, 26], // boardroom, beside the display, away from its screen
  [7, 35], [7, 36], // mail & print
  [22, 40], [22, 41], // game lounge
] as const).map(([x, y]) => ({ x, y }));

/** A piece at (x, y) in its default size, or w x h. */
const p = (kind: PieceKind, x: number, y: number, more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x, y, ...more });
const sized = (kind: PieceKind, x: number, y: number, w: number, h: number, chairs = false): PlacedPiece => p(kind, x, y, { w, h, ...(chairs ? { chairs } : {}) });

/** A back-to-back pod of four desks: two facing the camera behind, two facing away in front. */
const pod = (x: number, y: number): PlacedPiece[] => [p('deskBack', x, y), p('deskBack', x + 3, y), p('desk', x, y + 1), p('desk', x + 3, y + 1)];

/**
 * Engineering: three pods of four back-to-back desks stacked front to back, perpendicular to the
 * tall left wall, all a tile off it (ENG-07): x 1 stays a clear standing strip from the library door
 * down to the planning spot under the planning wall (whiteboard, build light and file wall:
 * core/planning-wall). The server room fills the back corner by the spine, its cooling cabinet in the
 * back corner clear of the rack aisles (ENG-13), and nothing tall stands before its front wall, so the racks and
 * the people at them show (the staff lockers are in the mail room); the lead's standing terminal
 * stands at the end of the front pod and the file cabinet beside it, and the aisle between the
 * middle and front pods (y 27) runs clear from the planning wall to the spine side, where the
 * room's name reads.
 */
const ENGINEERING: readonly PlacedPiece[] = [
  ...pod(2, 19), ...pod(2, 24), ...pod(2, 29),
  sized('whiteboard', 1, 27, 1, 5),
  sized('cabinet', 11, 28, 1, 4), p('terminal', 8, 29),
  p('cooler', 9, 32), p('recycleBins', 8, 32), p('plant', 12, 32),
  // Server room: four racks in a row with an aisle front and back, a cooling cabinet, no desk
  p('rack', 9, 19), p('rack', 10, 19), p('rack', 11, 19), p('rack', 12, 19), p('coolingCabinet', 12, 18),
];

/**
 * The furniture, in the default arrangement. Order matters only for ties: desks are numbered in
 * this order, and hire seats fill meeting rooms before the library, canteen and terrace.
 */
export const DEFAULT_PIECES: readonly PlacedPiece[] = [
  ...ENGINEERING,
  p('bench', 14, 2), p('plant', 15, 2), // under the window at the end of the spine (ENG-14)
  // Library: the wall of books along the back with a bookcase beside it and one on the left wall, two
  // lamp-lit study desks, and the reading nook by the spine door: two armchairs facing the coffee
  // table, a third turned to it, a reading lamp and a stack of books; nothing low on x 12 or y 16
  p('plant', 4, 10), p('shelf', 5, 10), sized('bookcase', 10, 10, 3, 1), sized('bookcase', 1, 12, 1, 3),
  p('studyDesk', 3, 14), p('studyDesk', 6, 14),
  p('rug', 9, 13), p('floorLamp', 8, 13), p('armchair', 10, 13), p('armchair', 11, 13), p('coffeeTable', 10, 14), p('armchair', 9, 14),
  p('bookstack', 8, 15),
  // Archive: the two filing rows lined up against its back walls in an L (one along the back wall, one
  // end-on along the left wall), so they hide only wall and the middle of the room stays open floor;
  // the staffed check-out desk by the library door, its clerk facing the way in
  sized('archiveRow', 2, 2, 4, 1), sized('archiveRow', 1, 2, 1, 4), p('archive', 3, 7),
  // Boss: the desk in the middle of the room facing the camera, the credenza under the window behind,
  // a reading lamp and the dog's bed on the left, two visitor chairs facing the desk on a rug
  p('credenza', 9, 2), p('bossDesk', 9, 4), p('plant', 7, 2), p('floorLamp', 7, 4), p('dogbed', 7, 6), p('rug', 9, 5),
  // Canteen: the kitchen run in the back corner, its far end clear of the terrace wall; the fridge, the
  // water cooler and the snack machine (its glass front on open floor) on the spine wall with the low bins
  // beyond, all clear of the walk from the door to the counter; three café tables for four, staggered
  p('coffee', 17, 2), p('fridge', 17, 4), p('vending', 17, 6), p('cooler', 17, 8), p('recycleBins', 17, 10),
  p('canteenTable', 21, 10), p('canteenTable', 26, 11), p('canteenTable', 23, 14),
  // Terrace: the pergola over its middle, off the kitchen wall, with a bistro set in its shade and a second
  // set behind it (no parasol beside the pergola), a planter in each back corner and a lounger by the kitchen wall, clear of the posts (BACK-07)
  p('pergola', 24, 4), p('bistroTable', 25, 5), p('bistroTable', 26, 3), p('planter', 23, 2), p('planter', 28, 2), sized('lounger', 23, 3, 1, 2),
  // Studio: the board on the back wall over a rug, a table for six, the material shelf on the back wall with
  // its front clear, the drawing desk by the side window, a plant on the corner pier
  p('easel', 18, 17), p('rug', 19, 18), sized('table', 21, 21, 3, 1, true), p('materialShelf', 25, 17), p('drawingDesk', 26, 20), p('plant', 28, 23),
  // Boardroom: one long table for twelve, the big display on the short (spine) wall facing it (SITE-13),
  // the two head chairs at the far end by the facade (SITE-18), a credenza on the back wall, plants in the
  // far corners clear of the walls (SITE-14)
  sized('tvStand', 17, 28, 1, 3), sized('table', 21, 28, 6, 2, true), p('credenza', 24, 25), p('plant', 27, 25), p('plant', 27, 32),
  // Staff lockers in the mail room's back-left corner against its tall left wall, their doors to the room:
  // nothing stands behind them on screen. Arrivals sign in at reception, hang the coat by the mail room
  // door and step through to them. Listed before the parcel lockers so arrivals use these first.
  sized('lockers', 1, 34, 1, 4),
  // Mail & print (FRONT-05): pigeonholes, copier and recycling on the back wall beside the staff lockers; the staffed service desk
  // facing the room, its clerk behind it; parcel lockers on the side wall by the door, the sorting
  // counter with the parcels on it under the window wall, a plant in the front corner
  p('mail', 2, 34), p('printer', 4, 34), p('recycleBins', 6, 34),
  sized('mailDesk', 2, 38, 3, 1), sized('lockers', 6, 39, 1, 4), p('sortingCounter', 1, 41), p('plant', 1, 43),
  // Lobby: the front-of-house counter facing the door, the big feature wall behind it, a clear lane either
  // side (x 10..11 and x 16) up to the spine and an open floor before the spine's mouth; the waiting sofa
  // facing reception across its table, a lamp and the coat rack in the back corner; the round huddle pod in
  // the back-right corner, its door to the lobby; the two check-in kiosks beside reception, out of the walk;
  // umbrellas by the door. The mat lies outside, where it shows (iso-lobby).
  sized('logoWall', 11, 38, 5, 1), sized('reception', 12, 40, 4, 1), p('kiosk', 18, 40), p('kiosk', 19, 40),
  sized('sofa', 8, 39, 1, 3), sized('rug', 9, 39, 2, 3), sized('coffeeTable', 9, 39, 1, 3), p('floorLamp', 8, 38),
  p('coatrack', 8, 36), p('umbrellaStand', 16, 43), p('bin', 12, 43),
  p('plant', 8, 34), p('plant', 21, 43),
  // Huddle: a round glass pod with its door to the lobby, four seats round a small table
  sized('pod', 17, 34, 5, 5), p('huddleTable', 19, 36),
  // Game lounge: the TV and the arcades on the back wall, a sofa facing the TV with a bean bag either side,
  // ping-pong with room at both ends, a plant in the back corner; the row before the table stays clear for the name
  p('tvStand', 24, 34), p('arcade', 26, 34), p('arcade', 27, 34), p('plant', 23, 34),
  p('rug', 24, 36), p('coffeeTable', 24, 36), p('sofaBack', 24, 38),
  sized('pingpong', 25, 41, 3, 2), p('beanbag', 23, 36), p('beanbag', 27, 36),
];

/** Standing room when every chair is taken, spread out (UI-20): no two side by side, none by a station or the door. */
const STANDING: readonly Slot[] = [slot(11, 43, 'up'), slot(19, 43, 'up'), slot(20, 15, 'up'), slot(27, 15, 'up'), slot(23, 43, 'up'), slot(14, 9, 'right')];

/** Windows in the tall back wall: one bay over the boss's credenza, one at the end of the spine, one by the kitchen. */
const WINDOWS: readonly Rect[] = [r(10, 0, 2, 2), r(14, 0, 2, 2), r(21, 0, 1, 2)];

/**
 * The main walking lines: in the lobby from the revolving door up either side of reception to the
 * spine's mouth; in the canteen from its door to the counter and to the terrace.
 */
const WALKWAYS: readonly Rect[] = [
  r(10, 34, 7, 4), r(10, 38, 1, 4), r(11, 39, 1, 3), r(16, 38, 1, 4), r(13, 42, 3, 2),
  r(18, 3, 2, 10), r(17, 12, 9, 1), r(24, 9, 2, 3),
];

/** The fixed building: everything but the furniture. */
export const MAIN_SHELL: FloorShell = {
  level: 0,
  name: 'Main',
  building: 'main-28x42',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  standing: STANDING,
  windows: WINDOWS,
  entrance: { x: 14, y: 43 },
  gates: [slot(28, 3, 'right')], // the terrace's garden gate (SITE-09)
  walkways: WALKWAYS,
};

export const MAIN: FloorPlan = planFromPieces(MAIN_SHELL, DEFAULT_PIECES);
