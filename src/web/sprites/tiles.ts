import type { SpriteSet } from './format';

/**
 * Floors, walls and doors. Original pixel art, 16 px grid, top-down 3/4, light top-left.
 * Floor tiles are 16x16 and wrap seamlessly; walls are 16x32 (3 px cap + 29 px face).
 * Sprites ending in "-preview" are 3x3 (or 3x1) repeats for checking seams only;
 * the game does not need them.
 */

type Rows = readonly string[];

// ---------------------------------------------------------------- floors

const FLOOR_WOOD: Rows = [
  'VVVVVUWWVVVVVVVV',
  'VVVVVUVVVVVVVVVV',
  'VVVVVUVVVVVVUUVV',
  'UUUUUUUUUUUUUUUU',
  'VVVVVVVVVVWWVVVV',
  'VVUUVVVVVVVVVVVV',
  'VVVVVVVVVVVVVVVV',
  'UUUUUUUUUUUUUUUU',
  'VVVVVVVVVVVVUWWV',
  'VVVVVVVVVVVVUVVV',
  'VVVVUUVVVVVVUVVV',
  'UUUUUUUUUUUUUUUU',
  'VWWVVVVVVVVVVVVV',
  'VVVVVVVVVVVVVVVV',
  'VVVVVVVVVUUVVVVV',
  'UUUUUUUUUUUUUUUU',
];

const FLOOR_WOOD_B: Rows = [
  'VVVVVVVVWWVVVVVV',
  'VVVVVVVVVVVVVVVV',
  'VVUUVVVVVVVVVVVV',
  'UUUUUUUUUUUUUUUU',
  'VVVUWWVVVVVVVVVV',
  'VVVUVVVVVUuVVVVV',
  'VVVUVVVVVVVVVVVV',
  'UUUUUUUUUUUUUUUU',
  'VVVVVVVVVVVVVWWV',
  'VVVVVVVVVVVVVVVV',
  'VVVVVVVUUVVVVVVV',
  'UUUUUUUUUUUUUUUU',
  'VVVVVVVVUWWVVVVV',
  'VVVVVVVVUVVVVVVV',
  'VVVUUVVVUVVVVVVV',
  'UUUUUUUUUUUUUUUU',
];

/** Office carpet: tufts are a lit fleck with its shadow one pixel down-right. */
const FLOOR_CARPET: Rows = [
  'ffffffffvfffffff',
  'ffFfffffffffffff',
  'fffvfffffffFffff',
  'ffffffffffffvfff',
  'ffffffffffffffff',
  'ffffffFfffffffff',
  'fffffffvffffffFf',
  'fffffffffffffffv',
  'ffffffffffffffff',
  'Ffffffffffffffff',
  'fvfffffffFffffff',
  'ffffffffffvfffff',
  'ffffffffffffffff',
  'ffffFffffffffFff',
  'fffffvffffffffvf',
  'fffffffFffffffff',
];

const FLOOR_CARPET_B: Rows = [
  'fffffFffffffffff',
  'ffffffvfffffffff',
  'fffffffffffffFff',
  'ffffffffffffffvf',
  'fFffffffffffffff',
  'ffvfffffffffffff',
  'fffffffffFffffff',
  'ffffffffffvfffff',
  'ffffffffffffffff',
  'fffffffffffffffF',
  'vfffFfffffffffff',
  'fffffvffffffffff',
  'fffffffffffFffff',
  'ffffffffffffvfff',
  'fFfffffFffffffff',
  'ffvfffffvfffffff',
];

/** Lounge: plum carpet with a stitched (dotted) diamond lattice, a knot at each crossing and soft tufts. */
const FLOOR_CARPET_LOUNGE: Rows = [
  'o666666656666666',
  '6666666666666666',
  '66o66666666666o6',
  '6666666666666666',
  '6666566666665666',
  '66666o6666666o66',
  '666666o666o66666',
  '6666666666666666',
  '56666666o6666666',
  '6666666666666666',
  '666666o666o66666',
  '6666666666666666',
  '6666566666665666',
  '66666o6666666o66',
  '66o66666666666o6',
  '6666666666666666',
];

/** Project room: blue carpet tiles, a dark seam on the right and bottom of each tile. */
const FLOOR_CARPET_PROJECT: Rows = [
  'JJJJJJJJJJJJJJJj',
  'JJlJJJJJJJJJJJJj',
  'JJJjJJJJJJJlJJJj',
  'JJJJJJJJJJJJjJJj',
  'JJJJJJJJJJJJJJJj',
  'JJJJJJlJJJJJJJJj',
  'JJJJJJJjJJJJJJlj',
  'JJJJJJJJJJJJJJJj',
  'JJJJJJJJJJJJJJJj',
  'lJJJJJJJJJJJJJJj',
  'JjJJJJJJJlJJJJJj',
  'JJJJJJJJJJjJJJJj',
  'JJJJJJJJJJJJJJJj',
  'JJJJlJJJJJJJJlJj',
  'JJJJJjJJJJJJJJjj',
  'jjjjjjjjjjjjjjjj',
];

const FLOOR_TILE_CHECK: Rows = [
  'KKKKKKKkXXXXXXXx',
  'KwwKKKKkXzXXXXXx',
  'KwKKKKKkXXXXXXXx',
  'KKKKKKKkXXXXXXXx',
  'KKKKKKKkXXXXXXXx',
  'KKKKKKKkXXXXXXXx',
  'KKKKKKKkXXXXXXXx',
  'kkkkkkkkxxxxxxxx',
  'XXXXXXXxKKKKKKKk',
  'XzXXXXXxKwwKKKKk',
  'XXXXXXXxKwKKKKKk',
  'XXXXXXXxKKKKKKKk',
  'XXXXXXXxKKKKKKKk',
  'XXXXXXXxKKKKKKKk',
  'XXXXXXXxKKKKKKKk',
  'xxxxxxxxkkkkkkkk',
];

// ---------------------------------------------------------------- walls

/** Back wall: lit cap, striped wallpaper, wooden chair rail, panelled wainscot, baseboard. */
const WALL: Rows = [
  'AAAAAAAAAAAAAAAA',
  'AAAAAAAAAAAAAAAA',
  'aaaaaaaaaaaaaaaa',
  'oooooooooooooooo',
  'zzzzzzzzzzzzzzzz',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAaAAAaAAAA',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAAAAAaAAAa',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAaAAAaAAAA',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAAAAAaAAAa',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAaAAAaAAAA',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAAAAAaAAAa',
  'AAAaAAAAAAAaAAAA',
  'AAAaAAAaAAAaAAAA',
  'WWWWWWWWWWWWWWWW',
  'VVVVVVVVVVVVVVVV',
  'UUUUUUUUUUUUUUUU',
  'zzzzzzzzzzzzzzzz',
  'AaaaaaazAaaaaaaz',
  'AaaaaaazAaaaaaaz',
  'AaaaaaazAaaaaaaz',
  'AaaaaaazAaaaaaaz',
  'AaaaaaazAaaaaaaz',
  'AAAAAAAAAAAAAAAA',
  'zzzzzzzzzzzzzzzz',
  'zzzzzzzzzzzzzzzz',
  'OOOOOOOOOOOOOOOO',
];

/** Same wall with a small wall socket on the wainscot, to break up long runs. */
const WALL_B: Rows = WALL.map((row, y) => {
  const socket: Record<number, string> = { 23: 'OOOO', 24: 'OwqO', 25: 'OqiO', 26: 'OOOO' };
  const part = socket[y];
  return part ? row.slice(0, 10) + part + row.slice(14) : row;
});

/** One step darker, for the side wall's shadow on the back wall (light comes from the left). */
const SHADE: Readonly<Record<string, string>> = { A: 'a', a: 'z', z: 'z', W: 'V', V: 'U', U: 'u', o: 'o', O: 'O' };

/** Vertical wall top seen from above (side walls, 8 px wide): outline, lit top, shaded right edge. */
const CAP_V_ROW = 'OAAAAaaO';

const WALL_CORNER_LEFT: Rows = WALL.map((row, y) => {
  if (y < 2) return 'O' + row.slice(1);
  if (y === 2) return 'OAAAAaa' + row.slice(7);
  return CAP_V_ROW + (SHADE[row[8]!] ?? row[8]) + row.slice(9);
});

const WALL_CORNER_RIGHT: Rows = WALL.map((row, y) => {
  if (y < 2) return row.slice(0, 15) + 'O';
  if (y === 2) return row.slice(0, 9) + 'AAAAaaO';
  return row.slice(0, 8) + CAP_V_ROW;
});

const WALL_CAP_H: Rows = ['OOOOOOOOOOOOOOOO', 'AAAAAAAAAAAAAAAA', 'AAAAAAAAAAAAAAAA', 'AAAAAAAAAAAAAAAA', 'AAAAAAAAAAAAAAAA', 'aaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaa', 'OOOOOOOOOOOOOOOO'];
const WALL_CAP_V: Rows = Array.from({ length: 16 }, () => CAP_V_ROW);
const WALL_CAP_TL: Rows = ['OOOOOOOO', 'OAAAAAAA', 'OAAAAAAA', 'OAAAAAAA', 'OAAAAAAA', 'OAAAAaaa', 'OAAAAaaa', 'OAAAAaaO'];
const WALL_CAP_TR: Rows = ['OOOOOOOO', 'AAAAAaaO', 'AAAAAaaO', 'AAAAAaaO', 'AAAAAaaO', 'aAAAAaaO', 'aAAAAaaO', 'OAAAAaaO'];
const WALL_CAP_BL: Rows = ['OAAAAaaO', 'OAAAAAAA', 'OAAAAAAA', 'OAAAAAAA', 'OAAAAAAA', 'Oaaaaaaa', 'Oaaaaaaa', 'OOOOOOOO'];
const WALL_CAP_BR: Rows = ['OAAAAaaO', 'AAAAAaaO', 'AAAAAaaO', 'AAAAAaaO', 'AAAAAaaO', 'aaaaaaaO', 'aaaaaaaO', 'OOOOOOOO'];

/** Low office partition, vertical run seen from above: wooden rail with a metal post every tile. */
const WALL_DIVIDER: Rows = [
  'OMmmmmNO',
  'ONNNNNnO',
  'OVVVVVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWVVWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWVWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
];

/** Bottom end of a divider run: rail ends and the partition's front face shows. */
const WALL_DIVIDER_END: Rows = [
  'OWWWWVUO',
  'OWWWWVUO',
  'OWVVWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OWWWWVUO',
  'OVVVVVUO',
  'OUUUUUuO',
  'OAaaaazO',
  'OAaaaazO',
  'OAaaaazO',
  'OAaaaazO',
  'OAaaaazO',
  'OAaaaazO',
  'OAAAAAaO',
  'OzzzzzzO',
  'OOOOOOOO',
  '.*******',
];

// ---------------------------------------------------------------- doors

/** Wall cap and wooden casing around a 10 px wide opening (x 3..12, rows 8..31). */
function inDoorFrame(opening: Rows, bottom: string): string[] {
  return [
    ...WALL.slice(0, 5),
    'OOOOOOOOOOOOOOOO',
    'OWWWWWWWWWWWWVUO',
    'OWVVVVVVVVVVVUUO',
    ...opening.map((inner) => 'OWV' + inner + 'VUO'),
    bottom,
  ];
}

const DOORWAY: Rows = inDoorFrame(
  [
    'OOOOOOOOOO',
    ...Array.from({ length: 17 }, () => 'Ooooooooo' + 'o'),
    'Ouuuuuuuuu',
    'Ouuuuuuuuu',
    'UUUUUUUUUU',
    'UUUUUUUUUU',
    'WWWWWWWWWW',
  ],
  'OOOVVVVVVVVVVOOO',
);

/** Leaf of the entrance door at full width (closed): glass light, raised panel, brass handle, kick plate. */
const LEAF_10: Rows = [
  'WVVVVVVVVU',
  'WVUUUUUUVU',
  'WVUwwLLUVU',
  'WVUwLLLUVU',
  'WVULLLLUVU',
  'WVULLLLUVU',
  'WVULLLlUVU',
  'WVULLllUVU',
  'WVUUUUUUVU',
  'WVVVVVVVVU',
  'WVVVVVVVyU',
  'WVVVVVVVcU',
  'WVWWWWWVVU',
  'WVWVVVVUVU',
  'WVWVVVVUVU',
  'WVWVVVVUVU',
  'WVVUUUUUVU',
  'WVVVVVVVVU',
  'mMMmmmmmmN',
  'NNNNNNNNNn',
  'UUUUUUUUUu',
];

const LEAF_7: Rows = [
  'WVVVVVU',
  'WUUUUVU',
  'WUwLUVU',
  'WULLUVU',
  'WULLUVU',
  'WULLUVU',
  'WULlUVU',
  'WUllUVU',
  'WUUUUVU',
  'WVVVVVU',
  'WVVVVyU',
  'WVVVVcU',
  'WWWWVVU',
  'WWVUVVU',
  'WWVUVVU',
  'WWVUVVU',
  'WVUUVVU',
  'WVVVVVU',
  'mMmmmmN',
  'NNNNNNn',
  'UUUUUUu',
];

const LEAF_5: Rows = [
  'VVVVU',
  'UUUVU',
  'UwUVU',
  'ULUVU',
  'ULUVU',
  'ULUVU',
  'UlUVU',
  'UlUVU',
  'UUUVU',
  'VVVVU',
  'VVVyU',
  'VVVcU',
  'VVUVU',
  'VUUVU',
  'VUUVU',
  'VUUVU',
  'UUUVU',
  'VVVVU',
  'mmmmN',
  'NNNNn',
  'UUUUu',
];

const LEAF_3: Rows = Array.from({ length: 21 }, (_, i) => (i === 18 ? 'mNn' : i === 19 ? 'NNn' : i === 20 ? 'UUu' : 'VUu'));

/** Daylight outside the entrance: sky, a cloud, a hedge and a paved path (7 px wide). */
const OUTSIDE: Rows = [
  'LLLLLLL',
  'LLLwwLL',
  'LLwwwwL',
  'LLLLLLL',
  'LLLLLLL',
  'LLLLLLL',
  'LLLLLLL',
  'GgLLGGL',
  'ggGGggG',
  'ggggggg',
  'gEggEgg',
  'EEEEEEE',
  'eeeeeee',
  'qqqqqqq',
  'qqiqqqi',
  'qqqqqqq',
  'iqqqiqq',
  'qqqqqqq',
  'qqiqqqq',
  'qqqqqiq',
  'qqqqqqq',
];

/** Door leaf of a given width on the left (hinge side), daylight visible to its right. */
function doorFrame(leaf: Rows): string[] {
  const w = leaf[0]!.length;
  const closed = w >= 10;
  const opening = leaf.map((row, i) => row + OUTSIDE[i]!.slice(7 - (10 - w)));
  const sill = closed ? 'OOOOOOOOOO' : 'U'.repeat(w) + 'W'.repeat(10 - w);
  const bottom = closed ? 'O'.repeat(16) : 'OOO' + 'O'.repeat(w) + 'U'.repeat(10 - w) + 'OOO';
  return inDoorFrame(['OOOOOOOOOO', ...opening, sill], bottom);
}

const DOOR_CLOSED = doorFrame(LEAF_10);
const DOOR_AJAR = doorFrame(LEAF_7);
const DOOR_HALF = doorFrame(LEAF_5);
const DOOR_OPEN = doorFrame(LEAF_3);

const DOOR_MAT: Rows = [
  '.OOOOOOOOOOOOOO.',
  '.ORRRRRRRRRRRrO.',
  '.ORVcVcVcVcVcQO.',
  '.ORVcVcVcVcVcQO.',
  '.ORVcVcVcVcVcQO.',
  '.ORVcVcVcVcVcQO.',
  '.ORVcVcVcVcVcQO.',
  '.ORVcVcVcVcVcQO.',
  '.OrQQQQQQQQQQQO.',
  '.OOOOOOOOOOOOOO.',
  '..**************',
];

const FLOOR_SHADOW_EDGE: Rows = ['****************', '****************', '*.*.*.*.*.*.*.*.', '................'];

// ---------------------------------------------------------------- previews

const repeat = (rows: Rows, nx: number, ny: number): string[] =>
  Array.from({ length: rows.length * ny }, (_, y) => rows[y % rows.length]!.repeat(nx));

const hcat = (...parts: Rows[]): string[] => parts[0]!.map((_, y) => parts.map((p) => p[y]!).join(''));

/** Pastes `top` onto `base` at (ox, oy); '.' is transparent, '*' darkens the pixel below one step. */
function paste(base: Rows, top: Rows, ox: number, oy: number): string[] {
  const out = base.map((r) => [...r]);
  const darker: Record<string, string> = { ...SHADE, W: 'V', V: 'U', U: 'u', f: 'v', F: 'f', v: 'o' };
  top.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const line = out[oy + y];
      if (!line || ch === '.' || line[ox + x] === undefined) return;
      line[ox + x] = ch === '*' ? (darker[line[ox + x]!] ?? line[ox + x]!) : ch;
    }),
  );
  return out.map((r) => r.join(''));
}

const ROOM_PREVIEW: Rows = (() => {
  const walls = hcat(WALL_CORNER_LEFT, WALL, DOOR_CLOSED, WALL_B, WALL_CORNER_RIGHT);
  const floor = hcat(...[FLOOR_WOOD, FLOOR_WOOD_B, FLOOR_WOOD, FLOOR_CARPET, FLOOR_CARPET_B]).concat(
    hcat(FLOOR_WOOD_B, FLOOR_WOOD, FLOOR_WOOD_B, FLOOR_CARPET_B, FLOOR_CARPET),
  );
  let room = [...walls, ...floor];
  for (let x = 0; x < 80; x += 16) room = paste(room, FLOOR_SHADOW_EDGE, x, 32);
  return paste(room, DOOR_MAT, 32, 32);
})();

// ---------------------------------------------------------------- set

const floor = (name: string, rows: Rows, note: string) => [
  { name, anchor: [8, 16] as const, note, frames: [rows] },
  { name: `${name}-preview`, anchor: [24, 48] as const, note: `3x3 seam check for ${name}.`, frames: [repeat(rows, 3, 3)] },
];

export const TILES: SpriteSet = {
  title: 'Tiles: floors, walls, doors',
  sprites: [
    ...floor('floor-wood', FLOOR_WOOD, 'Warm plank floor for boss office and lounge. Mix with floor-wood-b.'),
    ...floor('floor-wood-b', FLOOR_WOOD_B, 'Plank floor variant (other butt joints, a knot).'),
    ...floor('floor-carpet', FLOOR_CARPET, 'Office carpet, subtle tufts. Mix with floor-carpet-b.'),
    ...floor('floor-carpet-b', FLOOR_CARPET_B, 'Office carpet variant to break repetition.'),
    ...floor('floor-carpet-lounge', FLOOR_CARPET_LOUNGE, 'Plum lounge carpet with a large soft diamond lattice.'),
    ...floor('floor-carpet-project', FLOOR_CARPET_PROJECT, 'Blue carpet tiles for the project room.'),
    ...floor('floor-tile-check', FLOOR_TILE_CHECK, 'Kitchen checker, 8 px checks with grout and a glint.'),
    { name: 'wall', anchor: [8, 32], note: 'Back wall, 2 tiles tall: 3 px cap, wallpaper, chair rail, wainscot, baseboard.', frames: [WALL] },
    { name: 'wall-b', anchor: [8, 32], note: 'Back wall variant with a wall socket.', frames: [WALL_B] },
    { name: 'wall-preview', anchor: [24, 32], note: 'Seam check: wall, wall-b, wall.', frames: [hcat(WALL, WALL_B, WALL)] },
    { name: 'wall-corner-left', anchor: [8, 32], note: 'Left end of the back wall; the side wall top (wall-cap-v) runs down from x 0..7.', frames: [WALL_CORNER_LEFT] },
    { name: 'wall-corner-right', anchor: [8, 32], note: 'Right end of the back wall; side wall top at x 8..15.', frames: [WALL_CORNER_RIGHT] },
    { name: 'wall-cap-h', anchor: [8, 8], note: 'Horizontal wall top seen from above (16x8), e.g. a front/bottom wall.', frames: [WALL_CAP_H] },
    { name: 'wall-cap-v', anchor: [4, 16], note: 'Vertical wall top seen from above (8x16), side walls. Matches the corner pieces.', frames: [WALL_CAP_V] },
    { name: 'wall-cap-corner-tl', anchor: [4, 8], note: '8x8 joint: cap-h going right, cap-v going down.', frames: [WALL_CAP_TL] },
    { name: 'wall-cap-corner-tr', anchor: [4, 8], note: '8x8 joint: cap-h from the left, cap-v going down.', frames: [WALL_CAP_TR] },
    { name: 'wall-cap-corner-bl', anchor: [4, 8], note: '8x8 joint: cap-v from above, cap-h going right.', frames: [WALL_CAP_BL] },
    { name: 'wall-cap-corner-br', anchor: [4, 8], note: '8x8 joint: cap-v from above, cap-h from the left.', frames: [WALL_CAP_BR] },
    { name: 'wall-cap-preview', anchor: [16, 32], note: 'Seam check: a closed cap ring.', frames: [capRing()] },
    { name: 'wall-divider', anchor: [4, 16], note: 'Low partition, vertical run (8x16), wooden rail, metal post at the top of each tile.', frames: [WALL_DIVIDER] },
    { name: 'wall-divider-end', anchor: [4, 17], note: 'Bottom end of a divider run (8x18): front face and ground shadow.', frames: [WALL_DIVIDER_END] },
    { name: 'wall-divider-preview', anchor: [4, 48], note: 'Seam check: three dividers and the end piece.', frames: [[...repeat(WALL_DIVIDER, 1, 3), ...WALL_DIVIDER_END]] },
    { name: 'doorway', anchor: [8, 32], note: 'Open doorway in the back wall (no door), dark room beyond, wooden casing and threshold.', frames: [DOORWAY] },
    { name: 'door', anchor: [8, 32], note: 'Main entrance door. Frame 0 closed, frame 1 open (daylight, hedge and path outside).', frames: [DOOR_CLOSED, DOOR_OPEN] },
    { name: 'door-swing', anchor: [8, 32], fps: 10, note: 'Entrance door opening: closed, ajar, half, open. Play forward to open, backward to close; hold the last frame.', frames: [DOOR_CLOSED, DOOR_AJAR, DOOR_HALF, DOOR_OPEN] },
    { name: 'door-mat', anchor: [8, 10], note: 'Coir welcome mat with red border (16x11), placed on the floor tile below a door.', frames: [DOOR_MAT] },
    { name: 'floor-shadow-edge', anchor: [8, 0], note: '16x4 soft shadow strip drawn on the floor row right under a wall; anchor = top-centre.', frames: [FLOOR_SHADOW_EDGE] },
    { name: 'tiles-room-preview', anchor: [40, 64], note: 'Composition check only: corner, wall, door, wall-b, corner over wood and carpet.', frames: [ROOM_PREVIEW] },
  ],
};

/** A small closed ring of wall caps (32x32) for checking the joints. */
function capRing(): string[] {
  const top = hcat(WALL_CAP_TL, WALL_CAP_H, WALL_CAP_TR);
  const mid = Array.from({ length: 16 }, () => CAP_V_ROW + '.'.repeat(16) + CAP_V_ROW);
  const bottom = hcat(WALL_CAP_BL, WALL_CAP_H, WALL_CAP_BR);
  return [...top, ...mid, ...bottom];
}
