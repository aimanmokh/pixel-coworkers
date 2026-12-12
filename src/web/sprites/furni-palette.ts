import type { Palette } from './format';

/**
 * The "furni" palette: one cheerful, harmonious set of colours for the
 * redesigned rooms and furniture (chunky, readable pixel furniture in the
 * spirit of classic isometric hotel games, all original). Every sprite set
 * for the redesign uses this palette as its own (`palette: FURNI_PALETTE`).
 * Ramps run light -> dark; light comes from the top-left, so tops take the
 * lightest key, the left (+y) face the middle and the right (+x) face the
 * darkest. Use accents sparingly: one accent per object, two at most.
 */
export const FURNI_PALETTE: Palette = {
  // Ink
  O: '#2a2233', // outline on every object
  o: '#5a4a63', // inner lines, seams, creases
  '*': '#2a22333d', // soft ground shadow (translucent)

  // Warm neutrals: plaster, upholstery, paper, cream
  a: '#fbf6ee',
  b: '#efe6d6',
  c: '#ddd0bb',
  d: '#bfb09a',
  e: '#8f8170',
  f: '#5f5448',

  // Cool greys: metal, plastic, tech
  g: '#eef1f4',
  h: '#cfd6de',
  i: '#a3aebb',
  j: '#6f7b89',
  k: '#444d59',
  l: '#2b313b',

  // Honey wood (desks, tables, shelves, floor planks)
  m: '#f6d39c',
  n: '#e2ae6c',
  p: '#bd8346',
  q: '#8a5a2e',

  // Walnut (boss desk, premium pieces)
  r: '#b97c56',
  s: '#8c5638',
  t: '#5e3824',

  // Coral
  u: '#ff9b8a',
  v: '#e8584f',
  w: '#b23a3a',

  // Mustard
  x: '#ffd86b',
  y: '#f0b43c',
  z: '#c2862a',

  // Teal
  A: '#8fe3d2',
  B: '#3fb8a5',
  C: '#24806f',

  // Sky blue
  D: '#a9d8ff',
  E: '#5ea8f0',
  F: '#3a6fc0',

  // Lavender
  G: '#d9c6ff',
  H: '#a98bea',
  I: '#7458b8',

  // Leaf green (plants)
  J: '#b9e88a',
  K: '#6fc25a',
  L: '#3e8a43',

  // Blush pink
  M: '#ffc4d6',
  N: '#f28bb0',
  P: '#c45a86',

  // Screens and light
  Q: '#1d2b3a', // screen off / dark glass
  R: '#7ef0c9', // code glow
  S: '#ffe9a8', // lamp light / warm glow
  V: '#e05d5d', // error red on screens
  W: '#ffffff', // highlight glint

  // Glass
  T: '#d8f1ff',
  U: '#a8d8ee',
  X: '#7fb6d1',

  // --- Added by the style bible (docs/ART_STYLE.md). Additive only: no existing key changed. ---

  // Deep leaf: extends J K L for outdoor trees, hedges and the darkest foliage
  '0': '#2c5e3e',

  // Fixed skin ramp for art that is never recoloured (posters, photos, portraits), light -> dark
  '6': '#f7cfae',
  '7': '#dca07c',
  '8': '#a86a4a',
  '9': '#6b422e',

  // Street: asphalt and kerb shadow (pavement uses the cool greys g..j)
  '%': '#565a66',
  '&': '#3d404b',

  // Night: lit window / lamp core, and night sky seen through glass
  Y: '#ffcf73',
  Z: '#2a3a68',

  // Quiet carpets (polish pass): muted base + one-step seam, so floors stay calm (ART_STYLE section 11)
  '+': '#bdcca5', // sage office carpet
  '=': '#afbe97', // sage carpet seam / fleck
  '~': '#5f8a7f', // library teal carpet
  '^': '#557d72', // library carpet seam / fleck

  // RESERVED status colours. Only status signals may use these (build light, needs-you marker,
  // error and success badges); never as decoration. Error red light is V (above).
  '1': '#ffa31a', // needs-you amber (lit)
  '2': '#c2650c', // needs-you amber (dark / unlit rim)
  '3': '#55d68a', // success green (lit)
  '4': '#23905a', // success green (dark)
  '5': '#a82f3c', // error red (dark); pairs with V
};
