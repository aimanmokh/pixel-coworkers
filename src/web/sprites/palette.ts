import type { Palette } from './format';

/**
 * Pixel Coworkers master palette (56 colours). One printable ASCII character per colour.
 * Ramps run light -> dark. Light comes from the top-left, so the first key of a
 * ramp is the lit face/edge and the last is the shadowed side or crease.
 * Never add colours ad hoc: ask the art director (see docs/ART_STYLE.md).
 */
export const PALETTE: Palette = {
  // Outline / ink: O = outer outline on every object, o = soft inner line (creases, seams, lit-side outline on dark objects)
  O: '#1f1a28',
  o: '#4b3d4f',

  // Warm wood (desks, crates, shelves, floor trim): W lit top, V mid, U front/shadow, u grain gaps and deepest shade
  W: '#f0c48a',
  V: '#cf9459',
  U: '#9c623a',
  u: '#683d29',

  // Cool wall paint: A lit wall, a mid wall / wall shading, z baseboard and wall shadow
  A: '#dfe4e1',
  a: '#b5c4c8',
  z: '#8297a3',

  // Floor carpet (office): F light fleck, f base carpet, v carpet shadow / seams
  F: '#8e97b3',
  f: '#76809f',
  v: '#5f6888',

  // Kitchen tile: K light tile, k light tile grout/shade, X dark tile, x dark tile grout/shade
  K: '#f3ead6',
  k: '#d9cbb0',
  X: '#5f7186',
  x: '#485869',

  // Metal / grey (monitors, cabinets, legs, appliances): M highlight, m light, N mid, n dark
  M: '#e6e9ed',
  m: '#b7bec8',
  N: '#8a93a1',
  n: '#5e6676',

  // Greens (plants, lit LEDs): G leaf highlight, g leaf, E leaf shade, e deepest leaf / stem shadow
  G: '#b9e07a',
  g: '#79bf55',
  E: '#3f9150',
  e: '#26603f',

  // Reds / terracotta (pots, books, mugs, sofa accents): R light, r mid, Q dark
  R: '#ef8f6a',
  r: '#c9553f',
  Q: '#8c2c38',

  // Blues (fabric, books, glass, water): L light / glass, l mid, J dark, j deepest
  L: '#a5d3f2',
  l: '#5d9ad8',
  J: '#3e65ad',
  j: '#2a3f73',

  // Yellows (lamps, sticky notes, brass): Y glow, y gold, c ochre shadow
  Y: '#fff1a6',
  y: '#f6c64e',
  c: '#d38a2c',

  // Paper / white (paper, ceramic, whiteboard): w white, q paper shade, i paper deep shade
  w: '#fbf8ee',
  q: '#e8decb',
  i: '#c7b89e',

  // Screen glow: D bright text/glow, d screen colour, b dark screen background
  D: '#c6fff0',
  d: '#55d1b8',
  b: '#1d3a4a',

  // Skin, two fixed ramps for non-recolourable art (posters, photos): 1/2 light, 3/4 deep
  '1': '#f7cfae',
  '2': '#dc9f7b',
  '3': '#a86c4c',
  '4': '#70452f',

  // Purple (books, cushions, accents): 5 light, 6 dark
  '5': '#b892dc',
  '6': '#7c58ab',

  // RESERVED character recolour keys. Shown here in default colours; the game
  // swaps them per person. Only character sprites may use them.
  S: '#f5c6a0', // skin
  s: '#d8946e', // skin shadow
  H: '#5b3a2c', // hair
  h: '#3b2519', // hair shadow
  T: '#4f8ac9', // shirt
  t: '#3864a3', // shirt shadow
  P: '#3f4b66', // trousers
  p: '#2b3449', // trousers shadow
  B: '#2b2331', // shoes

  // Soft ground shadow (translucent), drawn under every free-standing object
  '*': '#1f1a2855',

  // --- Interior refresh (iso-interior.ts): calm premium office ---
  // Wall paint, recoloured per room: 7 lit face (walls along x), 8 shaded face (walls along y)
  '7': '#ebe4d8',
  '8': '#d2c9bb',
  // Light oak (skirting, door casing, oak floor): 9 lit, 0 mid, C seam / shade
  '9': '#e2c79d',
  '0': '#c6a475',
  C: '#9c7b55',
  // Charcoal (glass frames, chairs): Z charcoal, I graphite
  Z: '#3a3c42',
  I: '#5b5e66',
  // Sage carpet (engineering): + fleck, = base, - seam
  '+': '#a6b39f',
  '=': '#95a38e',
  '-': '#84927e',
  // Warm grey carpet (boardroom, huddle): : fleck, ; base, _ seam
  ':': '#b3aa9f',
  ';': '#a1978c',
  _: '#8e857a',
  // Forest carpet (library): ^ fleck, % base, & seam
  '^': '#5d7a66',
  '%': '#4d6857',
  '&': '#41594a',
  // Vinyl (print / server): ! fleck, @ base, $ seam
  '!': '#e2e4e2',
  '@': '#d5d8d7',
  $: '#c3c7c7',
  // Terrazzo base (flecks reuse = ; 0 ? <)
  '#': '#ece5d7',
  // Accents, used sparingly: ? muted teal, < clay
  '?': '#6f9c94',
  '<': '#c88d6c',
  // Glass: > pane edge tint, { frosted band (translucent)
  '>': '#c7dcdb',
  '{': '#eef5f377',
};
