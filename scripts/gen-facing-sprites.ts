import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACES, render, spriteSetFile, type Canvas, type Faces, type Model, type RenderedSprite } from './iso-model';
import {
  body, bookTops, CREAM, darker, DARK, lamp, LAVENDER, layer, LIGHT, OAK, PALE, PX, SCARLET, screenBack, SKY, SLATE, STEEL, TEAL, WALNUT, WARM,
} from './facing-models';

/**
 * Back views of the furniture kit, so a piece turned in the editor shows its back instead of its
 * front (docs/EDITOR.md, "Facing and sprites"; the art list is `wantedArt()` in src/core/catalog.ts).
 * Each is the piece seen from behind at its front sprite's size, height and materials; mirrored at
 * draw time they give the -x facing too. Writes src/web/sprites/furni-facing*.ts.
 * Usage: npx tsx scripts/gen-facing-sprites.ts
 */

type Draw = (c: Canvas) => void;

const desk = (len: number, faces: Faces, top: Faces, extra: Draw): Draw => (c) => {
  for (const x of [0.12, len - 0.22]) c.box(x, 0.2, x + 0.1, 0.8, 0, 13, { top: faces.right, left: faces.right, right: darker(faces.right) });
  c.box(0.1, 0.62, len - 0.1, 0.72, 4, 13, faces);
  c.box(0.02, 0.12, len - 0.02, 0.88, 13, 15, top);
  extra(c);
};

const counter = (len: number, faces: Faces, top: Faces, z = 19): Draw => (c) => body(c, { len, z1: z, faces, top, seam: 1, y0: 0.15, y1: 0.85 });

function bossDesk(c: Canvas): void {
  desk(3, WALNUT, WALNUT, (t) => {
    layer(t, (u) => {
      u.box(1.0, 0.3, 1.7, 0.42, 15, 16, SLATE);
      u.box(1.05, 0.42, 1.65, 0.46, 16, 22, { top: 'k', left: 'l', right: 'O' });
      u.box(2.2, 0.35, 2.5, 0.6, 15, 17, DARK);
    });
  })(c);
}

function checkoutDesk(c: Canvas): void {
  counter(3, OAK, WALNUT)(c);
  lamp(c, 0.6, 0.45, 19);
  layer(c, (t) => t.box(1.6, 0.3, 2.3, 0.6, 19, 20, CREAM));
}

function studyDesk(c: Canvas): void {
  desk(2, OAK, OAK, (t) => {
    lamp(t, 1.5, 0.4, 15, FACES.leaf);
    layer(t, (u) => u.box(0.4, 0.3, 0.9, 0.65, 15, 17, FACES.sky));
  })(c);
}

function receptionDesk(c: Canvas): void {
  counter(3, PALE, OAK)(c);
  screenBack(c, 1.0, 1.6, 0.25, 19, 27);
}

function receptionCounter(c: Canvas): void {
  counter(4, WALNUT, PALE, 21)(c);
  screenBack(c, 0.9, 1.5, 0.25, 21, 29);
  screenBack(c, 2.5, 3.1, 0.25, 21, 29);
}

function coffeeCounter(c: Canvas): void {
  counter(4, WARM, OAK)(c);
  layer(c, (t) => {
    t.box(0.6, 0.25, 1.4, 0.7, 19, 30, STEEL);
    t.sideBand(0.7, 0.7, 1.3, 26, 27, 'k');
    t.box(2.6, 0.3, 3.2, 0.65, 19, 25, CREAM);
  });
}

function sortingCounter(c: Canvas): void {
  counter(2, WARM, OAK)(c);
  layer(c, (t) => {
    t.box(0.3, 0.3, 1.0, 0.7, 19, 22, FACES.sky);
    t.box(1.2, 0.35, 1.7, 0.65, 19, 24, { top: 'm', left: 'n', right: 'p' });
  });
}

function kiosk(c: Canvas): void {
  counter(3, LIGHT, LIGHT, 12)(c);
  for (const x of [0.3, 1.2, 2.1]) screenBack(c, x, x + 0.6, 0.4, 12, 20);
}

function checkinKiosk(c: Canvas): void {
  c.box(0.3, 0.3, 0.7, 0.7, 0, 2, SLATE);
  c.box(0.42, 0.4, 0.58, 0.6, 2, 18, WARM);
  screenBack(c, 0.15, 0.85, 0.42, 18, 31);
}

function terminal(c: Canvas): void {
  body(c, { len: 2, z1: 18, faces: LIGHT, top: OAK, y0: 0.2, y1: 0.8 });
  screenBack(c, 0.15, 1.85, 0.45, 18, 42);
}

function tvStand(c: Canvas): void {
  body(c, { len: 2, z1: 10, faces: WALNUT, legs: 2, y0: 0.2, y1: 0.85 });
  screenBack(c, 0.12, 1.88, 0.46, 10, 32);
}

function boardroomDisplay(c: Canvas): void {
  body(c, { len: 3, z1: 12, faces: WALNUT, legs: 2, y0: 0.2, y1: 0.85, seam: 1 });
  screenBack(c, 0.15, 2.85, 0.45, 12, 42);
}

function easel(c: Canvas): void {
  for (const x of [0.4, 2.5]) c.box(x, 0.5, x + 0.1, 0.6, 0, 36, OAK);
  c.box(1.45, 0.62, 1.55, 0.7, 0, 30, OAK);
  c.box(0.25, 0.4, 2.75, 0.5, 14, 36, { top: 'b', left: 'c', right: 'd' });
  c.sideBand(0.5, 0.25, 2.75, 20, 21, 'p');
  c.box(0.2, 0.36, 2.8, 0.56, 12, 14, OAK);
}

function drawingDesk(c: Canvas): void {
  for (const x of [0.15, 1.7]) c.box(x, 0.25, x + 0.12, 0.75, 0, 16, SLATE);
  c.box(0.1, 0.55, 1.9, 0.65, 10, 12, SLATE);
  c.box(0.05, 0.15, 1.95, 0.9, 16, 18, { top: 'g', left: 'h', right: 'i' });
  c.box(0.05, 0.15, 1.95, 0.25, 18, 24, { top: 'g', left: 'h', right: 'i' });
  lamp(c, 1.7, 0.3, 24);
}

function arcade(c: Canvas): void {
  body(c, { len: 1, z1: 38, faces: LAVENDER, rails: [8, 30], y0: 0.15, y1: 0.85 });
  for (let z = 14; z < 26; z += 2) c.sideBand(0.85, 0.3, 0.7, z, z + 1, 'I');
}

function vending(c: Canvas): void {
  body(c, { len: 1, z1: 38, faces: SCARLET, rails: [6, 33], y0: 0.12, y1: 0.88 });
  for (let z = 12; z < 22; z += 2) c.sideBand(0.88, 0.3, 0.7, z, z + 1, 'w');
}

function fridge(c: Canvas): void {
  body(c, { len: 1, z1: 36, faces: TEAL, rails: [4], y0: 0.12, y1: 0.88 });
  for (let z = 8; z < 30; z += 3) c.sideBand(0.88, 0.25, 0.75, z, z + 1, 'l');
  for (const a of [0.25, 0.74]) c.sideBand(0.88, a, a + PX, 8, 28, 'l');
}

function coolingCabinet(c: Canvas): void {
  body(c, { len: 1, z1: 40, faces: { top: 'h', left: 'i', right: 'j' }, rails: [6, 34], y0: 0.1, y1: 0.9 });
  for (let z = 10; z < 30; z += 2) c.sideBand(0.9, 0.2, 0.8, z, z + 1, 'j');
}

function rack(c: Canvas): void {
  body(c, { len: 2, z1: 40, faces: DARK, seam: 1, rails: [4, 36], y0: 0.15, y1: 0.85 });
  for (const a of [0.3, 1.3]) for (let z = 8; z < 34; z += 3) c.sideBand(0.85, a, a + 0.4, z, z + 1, 'l');
  c.sideBand(0.85, 0.5, 0.5 + PX, 6, 34, 'C');
}

const storage = (len: number, z: number, faces: Faces, extra?: Draw): Draw => (c) => {
  body(c, { len, z1: z, faces, seam: 1, y0: 0.2, y1: 0.85 });
  extra?.(c);
};

function bookcase(c: Canvas): void {
  storage(3, 38, OAK, (t) => {
    layer(t, (u) => {
      u.box(2.2, 0.35, 2.6, 0.7, 38, 42, FACES.mustard);
      u.box(0.4, 0.4, 0.62, 0.62, 38, 41, CREAM);
      u.box(0.36, 0.38, 0.66, 0.66, 41, 44, FACES.leaf);
    });
  })(c);
}

function archiveRow(c: Canvas): void {
  storage(4, 28, LIGHT, (t) => {
    layer(t, (u) => {
      for (const x of [0.3, 1.4, 2.6]) u.box(x, 0.3, x + 0.7, 0.75, 28, 33, { top: 'm', left: 'n', right: 'p' });
    });
  })(c);
}

function credenza(c: Canvas): void {
  body(c, { len: 3, z1: 15, faces: WALNUT, legs: 3, seam: 1, y0: 0.12, y1: 0.75 });
  layer(c, (t) => {
    t.box(1.8, 0.28, 2.3, 0.6, 15, 18, CREAM);
    t.box(0.4, 0.3, 1.0, 0.6, 15, 17, LAVENDER);
  });
}

function shelf(c: Canvas): void {
  storage(4, 36, OAK, (t) => {
    layer(t, (u) => u.box(3.0, 0.4, 3.5, 0.7, 36, 40, FACES.leaf));
    bookTops(t, 0.3, 1.6, 0.35, 36);
  })(c);
}

function logoWall(len: number, z: number): Draw {
  return (c) => {
    c.box(0.05, 0.3, len - 0.05, 0.7, 0, 3, SLATE);
    c.box(0.1, 0.35, len - 0.1, 0.65, 3, z - 2, OAK);
    for (let a = 0.25; a < len - 0.15; a += 0.25) c.sideBand(0.65, a, a + PX, 4, z - 3, 'p');
    c.box(0.05, 0.3, len - 0.05, 0.7, z - 2, z, WALNUT);
  };
}

function armchair(c: Canvas): void {
  for (const x of [0.12, 0.8]) for (const y of [0.14, 0.78]) c.box(x, y, x + 0.08, y + 0.08, 0, 3, { top: 's', left: 's', right: 't' });
  c.box(0.08, 0.1, 0.92, 0.6, 3, 9, TEAL);
  c.box(0.08, 0.6, 0.92, 0.9, 3, 19, TEAL);
  c.sideBand(0.9, 0.08, 0.92, 17, 18, 'A');
  layer(c, (t) => {
    t.box(0.08, 0.1, 0.24, 0.92, 3, 13, TEAL);
    t.box(0.76, 0.1, 0.92, 0.92, 3, 13, TEAL);
  });
}

function lounger(c: Canvas): void {
  for (const x of [0.15, 1.75]) for (const y of [0.2, 0.75]) c.box(x, y, x + 0.08, y + 0.08, 0, 4, { top: 's', left: 's', right: 't' });
  c.box(0.1, 0.15, 1.9, 0.85, 4, 7, WALNUT);
  c.box(0.15, 0.2, 1.85, 0.8, 7, 9, { top: 'a', left: 'A', right: 'B' });
  c.box(0.1, 0.15, 0.5, 0.85, 9, 16, TEAL);
}

function mailUnit(c: Canvas): void {
  storage(2, 30, OAK)(c);
}

function printer(c: Canvas): void {
  body(c, { len: 2, z1: 8, faces: OAK, y0: 0.2, y1: 0.8 });
  c.box(0.3, 0.25, 1.7, 0.75, 8, 18, LIGHT);
  c.sideBand(0.75, 0.5, 1.5, 12, 13, 'j');
  c.box(0.5, 0.3, 1.5, 0.5, 18, 19, { top: 'a', left: 'b', right: 'c' });
}

function cabinet(c: Canvas): void {
  body(c, { len: 2, z1: 28, faces: { top: 'g', left: 'h', right: 'i' }, seam: 1, rails: [10, 19], y0: 0.1, y1: 0.85 });
}

function lockers(c: Canvas): void {
  body(c, { len: 4, z1: 36, faces: SKY, seam: 1, rails: [32], y0: 0.2, y1: 0.85 });
}

function materialShelf(c: Canvas): void {
  storage(3, 32, LIGHT, (t) => {
    for (const z of [10, 21]) t.sideBand(0.85, 0.06, 2.94, z, z + 1, 'j');
    layer(t, (u) => u.box(1.8, 0.35, 2.5, 0.7, 32, 36, { top: 'm', left: 'n', right: 'p' }));
  })(c);
}

const m = (name: string, w: number, h: number, zMax: number, draw: Draw, what: string): Model => ({
  name, w, h, zMax, frames: [draw], note: `${what} seen from behind (the piece turned 180 in the editor; mirrored for 90). Footprint ${w}x${h}.`,
});

export const BACK_MODELS: readonly Model[] = [
  m('iso-boss-desk-back', 3, 1, 23, bossDesk, 'Boss desk in walnut, a monitor back and the phone'),
  m('iso-checkout-desk-back', 3, 1, 33, checkoutDesk, 'Archive check-out counter, oak panels, walnut top, brass lamp'),
  m('iso-study-desk-back', 2, 1, 29, studyDesk, 'Library reading desk with its green lamp'),
  m('iso-reception-desk-back', 3, 1, 28, receptionDesk, 'Reception desk, the staff side: cream panels, oak top, a monitor back'),
  m('iso-reception-counter-back', 4, 1, 30, receptionCounter, 'Reception counter, the staff side: walnut panels, cream top, two monitor backs'),
  m('iso-coffee-counter-back', 4, 1, 31, coffeeCounter, 'Coffee counter: cream cabinets, oak top, the espresso machine and canisters'),
  m('iso-sorting-counter-back', 2, 1, 25, sortingCounter, 'Mail sorting counter with its trays'),
  m('iso-kiosk-back', 3, 1, 21, kiosk, 'Three-screen check-in kiosk counter'),
  m('iso-checkin-kiosk-back', 1, 1, 32, checkinKiosk, 'Single check-in kiosk: pedestal and screen back'),
  m('iso-terminal-back', 2, 1, 43, terminal, 'Standing terminal: console and tall screen back'),
  m('iso-tv-stand-back', 2, 1, 33, tvStand, 'Walnut media console and TV back'),
  m('iso-boardroom-display-back', 3, 1, 43, boardroomDisplay, 'Boardroom display: walnut stand and wide screen back'),
  m('iso-easel-back', 3, 1, 37, easel, 'Studio easel: canvas back on an oak A-frame'),
  m('iso-drawing-desk-back', 2, 1, 37, drawingDesk, 'Drafting desk: slate trestles, the board\'s raised back edge, arm lamp'),
  m('iso-arcade-back', 1, 1, 39, arcade, 'Arcade cabinet: lavender back panel and vents'),
  m('iso-vending-back', 1, 1, 39, vending, 'Snack machine: red back panel and vents'),
  m('iso-fridge-back', 1, 1, 37, fridge, 'Fridge: teal back with its cooling coil'),
  m('iso-cooling-cabinet-back', 1, 1, 41, coolingCabinet, 'Cooling cabinet: grey back grille'),
  m('iso-server-rack-back', 2, 1, 41, rack, 'Two server racks: charcoal back doors, vents and a cable run'),
  m('iso-bookcase-back', 3, 1, 45, bookcase, 'Tall honey bookcase back panel with its box and plant on top'),
  m('iso-bookshelf-back', 4, 1, 41, shelf, 'Oak bookshelf back panel with books and a plant on top'),
  m('iso-archive-row-back', 4, 1, 34, archiveRow, 'Grey filing row with archive boxes on top'),
  m('iso-credenza-back', 3, 1, 19, credenza, 'Walnut credenza back on short legs'),
  m('iso-mail-back', 2, 1, 31, mailUnit, 'Oak mail pigeonhole unit back'),
  m('iso-printer-back', 2, 1, 20, printer, 'Printer on its oak stand'),
  m('iso-cabinet-back', 2, 1, 29, cabinet, 'Light steel file cabinet back (one two-tile segment)'),
  m('iso-lockers-back', 4, 1, 37, lockers, 'Bank of sky-blue lockers, back panel'),
  m('iso-material-shelf-back', 3, 1, 37, materialShelf, 'Steel material shelf back with a sample box'),
  m('iso-logo-wall-3-back', 3, 1, 35, logoWall(3, 34), 'Logo wall back: honey slats, slate plinth, walnut cap'),
  m('iso-logo-wall-back', 4, 1, 45, logoWall(4, 44), 'Logo wall back: honey slats, slate plinth, walnut cap'),
  m('iso-logo-wall-5-back', 5, 1, 49, logoWall(5, 48), 'Logo wall back: honey slats, slate plinth, walnut cap'),
  m('iso-armchair-back', 1, 1, 20, armchair, 'Teal armchair from behind'),
  m('iso-lounger-back', 2, 1, 17, lounger, 'Lounger along x, its raised back at the -x end'),
];

const sprites: RenderedSprite[] = BACK_MODELS.map(render);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const half = Math.ceil(sprites.length / 2);
const DOC = 'Back views of the furniture kit for the editor\'s 4-way turns (docs/EDITOR.md, "Facing and sprites").';
const GEN = 'scripts/gen-facing-sprites.ts';
[sprites.slice(0, half), sprites.slice(half)].forEach((part, i) => {
  const suffix = i === 0 ? '' : '-2';
  const constName = i === 0 ? 'FURNI_FACING' : 'FURNI_FACING_2';
  writeFileSync(join(root, 'src', 'web', 'sprites', `furni-facing${suffix}.ts`), spriteSetFile(constName, `Furni: back views (part ${i + 1})`, DOC, GEN, part));
  process.stdout.write(`furni-facing${suffix}.ts (${constName}): ${part.map((s) => s.name).join(', ')}\n`);
});
