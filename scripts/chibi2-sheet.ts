import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, type Sprite } from '../src/web/sprites/format';
import { CHIBI2_ANCHORS, CHIBI2_PROTO } from '../src/web/sprites/chibi2-proto';
import { ANIMS2, body2Name, type Chibi2Anim } from '../src/web/sprites/chibi2-proto/body';
import { FACES2, type Face2 } from '../src/web/sprites/chibi2-proto/head';
import { CHIBI2_PALETTE, type View } from '../src/web/sprites/chibi2-proto/kit';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';
import { SPRITES } from '../src/web/sprites/index';
import { bodyName, PEOPLE_SPRITES } from '../src/web/sprites/people/index';
import { compose as composeV1 } from '../src/web/people/compose';
import { face3q, FACE_COLOURS } from '../src/web/people/faces3q';
import { lookFor } from '../src/web/people/look';
import { PERSON_NAMING } from '../src/web/people/names';
import { gif, Img, png, text } from './sheet-lib';

/**
 * Chibi v2 prototype sheet for the 2x world (docs/CHIBI2.md): docs/art/chibi2-proto.png (8 looks,
 * every animation in both views, faces, a height lineup and an office scene on 64x32 tiles) and
 * docs/art/chibi2-proto.gif (the scene, animated). The 2x furniture does not exist yet, so today's
 * desk, chair, plant, sofa, bookshelf and door are shown nearest-neighbour 2x as stand-ins, and so
 * is today's v1 chibi, purely for size.
 * Usage: npx tsx scripts/chibi2-sheet.ts [big i,j | crop x y w h]
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#e9dfcc';
type XY = readonly [number, number];

/* ------------------------------------------------------------------ colours */

const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex = (c: readonly number[]): string => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** Lighten toward warm white (k > 0) or darken toward warm ink (k < 0). */
const tone = (h: string, k: number): string => {
  const [r, g, b] = rgb(h);
  const to = k > 0 ? [255, 248, 236] : [30, 20, 40];
  const t = Math.abs(k);
  return hex([r + (to[0]! - r) * t, g + (to[1]! - g) * t, b + (to[2]! - b) * t]);
};

/* ------------------------------------------------------------------ looks */

interface Look2 {
  readonly hair: string;
  readonly top: 'tee' | 'hoodie' | 'shirt';
  readonly skin: string;
  readonly hairC: string;
  readonly topC: string;
  readonly bottom: string;
  readonly shoe: string;
  /** Iris colour (anime eyes come in colours). */
  readonly iris: string;
  readonly glasses?: string;
  readonly cap?: string;
}

/** Natural and bold anime hair colours side by side, across the live skin ramp. */
const LOOKS: readonly Look2[] = [
  { hair: 'short', top: 'tee', skin: '#f2c39b', hairC: '#5a3a2c', topC: '#5ea8f0', bottom: '#3b4566', shoe: '#e8584f', iris: '#3fb8a5', glasses: '#c2402e' },
  { hair: 'curly', top: 'hoodie', skin: '#9a6440', hairC: '#3a2f45', topC: '#f0b43c', bottom: '#4a535f', shoe: '#eef1f4', iris: '#d98a3a' },
  { hair: 'long', top: 'shirt', skin: '#ffdcc2', hairC: '#f28bb0', topC: '#8fe3d2', bottom: '#5a4a63', shoe: '#8a5a2e', iris: '#a056d6' },
  { hair: 'bun', top: 'tee', skin: '#e0a374', hairC: '#4a62c8', topC: '#f28bb0', bottom: '#2e3440', shoe: '#fbf6ee', iris: '#4a62c8', glasses: '#2e3440' },
  { hair: 'tudung', top: 'hoodie', skin: '#c48557', hairC: '#a98bea', topC: '#fbf6ee', bottom: '#3b4566', shoe: '#5f5448', iris: '#7a4a2c' },
  { hair: 'buzz', top: 'shirt', skin: '#6e4630', hairC: '#d8dce6', topC: '#6fc25a', bottom: '#4a6fa5', shoe: '#2e3440', iris: '#e8584f' },
  { hair: 'short', top: 'hoodie', skin: '#f2c39b', hairC: '#ffcf4a', topC: '#a98bea', bottom: '#3b4566', shoe: '#fbf6ee', iris: '#3a6fc0', cap: '#3fb8a5' },
  { hair: 'tudung', top: 'tee', skin: '#f7d2b4', hairC: '#3fb8a5', topC: '#ff9b8a', bottom: '#4a535f', shoe: '#e8584f', iris: '#3fb8a5', glasses: '#5f5448' },
];

function colours(l: Look2): Record<string, string> {
  const longSleeves = l.top !== 'tee';
  const top = [l.topC, tone(l.topC, -0.25), tone(l.topC, -0.45)];
  const cap = l.cap ?? '#e8584f';
  return {
    S: l.skin, s: tone(l.skin, -0.16), '!': tone(l.skin, -0.32),
    H: l.hairC, h: tone(l.hairC, -0.28), '^': tone(l.hairC, 0.3), ':': tone(l.hairC, 0.62), '=': tone(l.hairC, -0.55),
    T: top[0]!, t: top[1]!, '+': top[2]!,
    P: l.bottom, p: tone(l.bottom, -0.25), '~': tone(l.bottom, -0.45),
    B: l.shoe, A: cap, o: tone(cap, -0.3), $: l.glasses ?? '#8c3b2e',
    '@': tone(l.iris, 0.15), '#': tone(l.iris, -0.5),
    Y: longSleeves ? top[0]! : l.skin, Z: longSleeves ? top[1]! : tone(l.skin, -0.16),
  };
}

/* ------------------------------------------------------------------ composer */

const SPR = new Map(CHIBI2_PROTO.sprites.map((s) => [s.name, s]));
const sprite = (n: string): Sprite => {
  const s = SPR.get(n);
  if (!s) throw new Error(`missing ${n}`);
  return s;
};

function stampInto(img: Img, s: Sprite, f: number, [ax, ay]: XY, col: Record<string, string>): void {
  s.frames[f % s.frames.length]!.forEach((row, y) =>
    [...row].forEach((ch, x) => ch !== '.' && img.put(ax - s.anchor[0] + x, ay - s.anchor[1] + y, col[ch] ?? CHIBI2_PALETTE[ch]!)),
  );
}

/** The bold outer outline: ink on every empty pixel next to the figure (not on the shadow row). */
function inkOutline(img: Img, ink: string, shadowRow: number): void {
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < img.w && y < img.h && y !== shadowRow && img.px[(y * img.w + x) * 4 + 3]! > 200;
  const add: XY[] = [];
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) if (!solid(x, y) && y !== shadowRow && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) add.push([x, y]);
  add.forEach(([x, y]) => img.put(x, y, ink));
}

const DEFAULT_FACE: Record<Chibi2Anim, Face2> = { idle: 'neutral', walk: 'neutral', sit: 'neutral', 'sit-type': 'focused' };

function person2(l: Look2, anim: Chibi2Anim, view: View, f: number, face: Face2 = DEFAULT_FACE[anim], talk = 0): Img {
  const img = new Img(48, 56);
  const name = body2Name(anim, view);
  const a = CHIBI2_ANCHORS.get(name)!;
  const col = colours(l);
  const head = a.head[f]!;
  stampInto(img, sprite(name), f, [24, 55], col);
  stampInto(img, sprite(`chibi2-top-${l.top}-${view}`), 0, a.neck[f]!, col);
  stampInto(img, sprite(`${name}-front`), f, [24, 55], col);
  stampInto(img, sprite(`chibi2-hair-${l.cap && l.hair === 'short' ? 'short-flat' : l.hair}-${view}`), 0, head, col);
  if (l.glasses && !(view === 'ne' && (l.hair === 'tudung' || l.hair === 'long'))) stampInto(img, sprite(`chibi2-acc-glasses-${view}`), 0, head, col);
  for (const [x, y, k] of FACES2[face][face === 'talking' ? talk : 0]!) if (view === 'se' || k === 'D' || k === 'E') img.put(head[0] + x, head[1] + y, col[k] ?? CHIBI2_PALETTE[k]!);
  if (l.cap) stampInto(img, sprite(`chibi2-acc-cap-${view}`), 0, head, col);
  inkOutline(img, '#1a1422', 55);
  return img;
}

/** Today's v1 chibi through the live composer, scaled 2x as a stand-in for comparison. */
function personV1(sid: string, view: View): Img {
  const look = lookFor(sid);
  const body = { name: bodyName(look.build, 'idle', view), anim: 'idle', wanted: 'idle', view } as const;
  const c = composeV1({ look, body, frame: 0, naming: PERSON_NAMING, sprites: (n) => PEOPLE_SPRITES.get(n) });
  const img = new Img(24, 32);
  const grid = (g: typeof c.under): void => g.forEach((row, y) => row.forEach((p, x) => p && img.put(x, y, p)));
  grid(c.under);
  if (view === 'se') for (const [x, y, k] of face3q('neutral', false).features) img.put(c.head[0] + x - 2, c.head[1] + y - 3, k === 's' ? look.skin[1] : FACE_COLOURS[k]);
  if (c.over) grid(c.over);
  const big = new Img(48, 64);
  big.blit(img, 0, 0, 2);
  return big;
}

/* ------------------------------------------------------------------ 2x stand-in furniture and the scene */

/** A live 1x furni sprite, scaled 2x nearest-neighbour (anchor doubled). */
function furni2(img: Img, name: string, frame: number, [x, y]: XY): void {
  const s = SPRITES.get(name);
  if (!s) throw new Error(`missing furni ${name}`);
  const pal = s.palette ?? FURNI_PALETTE;
  s.frames[frame]!.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      for (let d = 0; d < 4; d++) img.put(x - s.anchor[0] * 2 + i * 2 + (d % 2), y - s.anchor[1] * 2 + j * 2 + (d >> 1), pal[ch]!);
    }),
  );
}

const O: XY = [200, 30];
const tile = (gx: number, gy: number): XY => [O[0] + (gx - gy) * 32, O[1] + (gx + gy) * 16];
const centre = (gx: number, gy: number): XY => [tile(gx, gy)[0], tile(gx, gy)[1] + 16];

function floor(img: Img, gw: number, gh: number): void {
  for (let gx = 0; gx < gw; gx++)
    for (let gy = 0; gy < gh; gy++) {
      const [nx, ny] = tile(gx, gy);
      for (let j = 0; j < 32; j++) {
        const half = j < 16 ? j * 2 + 2 : (31 - j) * 2 + 2;
        for (let i = -half; i < half; i++) img.put(nx + i, ny + j, (gx + gy) % 2 ? '#e2ae6c' : '#d9a462');
      }
    }
}

const fr = (anim: Chibi2Anim, tick: number, phase = 0): number => (Math.floor((tick * ANIMS2[anim].fps) / 24) + phase) % ANIMS2[anim].frames;
const at2 = (img: Img, src: Img, [x, y]: XY, flip = false) => (): void => img.blit(src, x - (flip ? 23 : 24), y - 55, 1, flip);

/** The office scene on 64x32 tiles, 24 ticks a second; painter's order by depth like the game. */
function scene(tick: number): Img {
  const img = new Img(400, 250);
  img.rect(0, 0, img.w, img.h, BG);
  floor(img, 6, 5);
  const walked = ((tick % 72) / 72) * 2.5;
  const [wx, wy] = centre(0, 3);
  const items: (readonly [number, () => void])[] = [
    [3.9, () => furni2(img, 'iso-bookshelf', 0, tile(0, 0))],
    [5.9, () => furni2(img, 'iso-plant', 0, tile(5, 0))],
    [4.0, () => furni2(img, 'iso-desk', 2, tile(1, 1))],
    [4.5, at2(img, person2(LOOKS[0]!, 'sit-type', 'ne', fr('sit-type', tick)), centre(2, 2))],
    [4.6, () => furni2(img, 'iso-chair', 0, tile(2, 2))],
    [5, at2(img, person2(LOOKS[4]!, 'idle', 'se', fr('idle', tick), 'happy'), centre(4, 1))],
    [6.2, () => img.blit(personV1('demo-10', 'se'), centre(5, 1)[0] - 24, centre(5, 1)[1] - 62)],
    [7, at2(img, person2(LOOKS[1]!, 'idle', 'se', fr('idle', tick, 2)), centre(4, 3), true)],
    [7.9, () => furni2(img, 'iso-sofa', 0, tile(1, 4))],
    [3 + walked, at2(img, person2(LOOKS[6]!, 'walk', 'se', fr('walk', tick)), [Math.round(wx + walked * 32), Math.round(wy + walked * 16)])],
  ];
  [...items].sort((p, q) => p[0] - q[0]).forEach(([, draw]) => draw());
  text(img, '1X FURNITURE SHOWN AT 2X (STAND-IN)', 4, img.h - 10, 1, '#5a4a63');
  return img;
}

/** Draw a stand-in centred on cx with its lowest pixel on the floor line. */
function onLine(img: Img, name: string, frame: number, cx: number, base: number): void {
  const s = SPRITES.get(name)!;
  const rows = s.frames[frame]!;
  const bottom = rows.reduce((b, r, j) => (/[^.]/.test(r) ? j : b), 0);
  furni2(img, name, frame, [cx - rows[0]!.length + s.anchor[0] * 2, base - bottom * 2 - 1 + s.anchor[1] * 2]);
}

/** Everything on one floor line, with guides at v2 (52), v1 at 2x (56) and the door target at 2x (76). */
function lineup(): Img {
  const img = new Img(1140, 170);
  img.rect(0, 0, img.w, img.h, BG);
  const base = 160;
  img.rect(0, base + 1, img.w, 1, '#c2b292');
  ([[52, 'V2 52 = DOOR OPENING 26X2'], [56, 'V1 28X2'], [76, 'DOOR TARGET 38X2']] as const).forEach(([h, label]) => {
    for (let x = 0; x < img.w; x += 3) img.put(x, base - h, '#e8584f');
    text(img, label, img.w - 200, base - h - 7, 1, '#b23a3a');
  });
  let x = 10;
  const step = (w: number): number => {
    const cx = x + w / 2;
    x += w + 12;
    return cx;
  };
  img.blit(personV1('demo-10', 'se'), step(48) - 24, base - 63);
  for (const i of [0, 2, 4, 6]) img.blit(person2(LOOKS[i]!, 'idle', 'se', 0), step(48) - 24, base - 55);
  for (const [name, frame, w] of [['iso-iwall-door-x', 0, 64], ['iso-chair', 1, 64], ['iso-desk', 2, 128], ['iso-plant', 0, 64], ['iso-sofa', 0, 128], ['iso-bookshelf', 0, 160]] as const) onLine(img, name, frame, step(w), base);
  text(img, 'V1 AT 2X, THEN FOUR V2 LOOKS. DOOR, CHAIR, DESK, PLANT, SOFA, BOOKSHELF: 1X ART SHOWN AT 2X (STAND-IN)', 10, 4, 1, '#5a4a63');
  return img;
}

/* ------------------------------------------------------------------ sheet */

interface Pen {
  readonly img: Img;
  y: number;
}
const title = (p: Pen, s: string): void => {
  text(p.img, s, 12, p.y, 3);
  p.y += 26;
};

function looks(p: Pen): void {
  title(p, '1. EIGHT LOOKS (IDLE SE 3X, NE 2X, 1X)');
  LOOKS.forEach((l, i) => p.img.blit(person2(l, 'idle', 'se', 0, i === 3 ? 'happy' : 'neutral'), 4 + i * 148, p.y, 3));
  p.y += 172;
  LOOKS.forEach((l, i) => {
    p.img.blit(person2(l, 'idle', 'ne', 0), 4 + i * 148, p.y, 2);
    p.img.blit(person2(l, 'idle', 'se', 0), 100 + i * 148, p.y + 56, 1);
  });
  p.y += 120;
}

function anims(p: Pen): void {
  title(p, '2. ANIMATIONS (2X), SE THEN NE: IDLE 4F 4FPS, WALK 8F 12FPS WITH SQUASH, SIT 2F, SIT-TYPE 4F 8FPS');
  for (const a of ['idle', 'walk', 'sit', 'sit-type'] as const) {
    text(p.img, a.toUpperCase(), 12, p.y + 50, 2);
    const n = ANIMS2[a].frames;
    const cell = a === 'walk' ? 66 : 100;
    (['se', 'ne'] as const).forEach((v, vi) => {
      for (let f = 0; f < n; f++) p.img.blit(person2(LOOKS[a === 'walk' ? 6 : 0]!, a, v, f), 110 + (vi * n + f) * cell + vi * 12, p.y, a === 'walk' ? 1 : 2);
    });
    p.y += a === 'walk' ? 64 : 120;
  }
  text(p.img, 'WALK AT 2X:', 12, p.y + 50, 2);
  for (let f = 0; f < 8; f++) p.img.blit(person2(LOOKS[6]!, 'walk', 'se', f), 110 + f * 100, p.y, 2);
  p.y += 120;
}

function faces(p: Pen): void {
  title(p, '3. ANIME FACES (4X AND 1X): CODE-DRAWN TABLES; FROM BEHIND ONLY THE SWEAT DROP');
  const list: readonly (readonly [Face2, number])[] = [['neutral', 0], ['blink', 0], ['happy', 0], ['worried', 0], ['focused', 0], ['asleep', 0], ['talking', 0], ['talking', 1]];
  list.forEach(([face, t], i) => {
    const l = LOOKS[[0, 2, 3, 4, 5, 6, 7, 1][i]!]!;
    const full = person2(l, 'idle', 'se', 0, face, t);
    const crop = new Img(36, 36);
    crop.blit(full, -6, -1);
    const x = 4 + i * 148;
    p.img.blit(crop, x, p.y, 4);
    text(p.img, `${face.toUpperCase()}${face === 'talking' ? ` ${t + 1}` : ''}`, x, p.y + 148, 2);
    p.img.blit(full, x + 96, p.y + 150, 1);
  });
  p.y += 214;
}

function scale(p: Pen): void {
  title(p, '4. HEIGHTS ON ONE FLOOR LINE IN THE 2X WORLD (1X)');
  p.img.blit(lineup(), 12, p.y, 1);
  p.y += 180;
  title(p, '5. OFFICE SCENE ON 64X32 TILES (1X LEFT, 2X RIGHT); SMALL FIGURE AT THE PLANT = TODAY\'S V1 AT 2X');
  const s = scene(0);
  p.img.blit(s, 4, p.y, 1);
  p.img.blit(s, 410, p.y, 2);
  p.y += 510;
}

function strip(p: Pen): void {
  title(p, '6. ANIMATED (ALSO DOCS/ART/CHIBI2-PROTO.GIF): 8 FRAMES, 1/12 S APART (1X)');
  for (let k = 0; k < 8; k++) {
    const crop = new Img(280, 200);
    crop.blit(scene(k * 2), -40, -10);
    p.img.blit(crop, 4 + (k % 4) * 296, p.y + Math.floor(k / 4) * 210, 1);
  }
  p.y += 420;
}

function sheet(): Img {
  const p: Pen = { img: new Img(1200, 2600), y: 12 };
  p.img.rect(0, 0, p.img.w, p.img.h, BG);
  title(p, 'BULLPEN CHIBI V2 FOR THE 2X WORLD - ANIME STYLE PROTOTYPE (48X56, ANCHOR 24,55)');
  [looks, anims, faces, scale, strip].forEach((s) => s(p));
  const out = new Img(p.img.w, p.y + 12);
  out.blit(p.img, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ main */

const problems = validate(CHIBI2_PROTO, CHIBI2_PROTO.palette!);
if (problems.length) throw new Error(problems.join('\n'));
const mode = process.argv[2];
const preview = join(root, 'assets-preview');
mkdirSync(preview, { recursive: true });
if (mode === 'big') {
  const idx = (process.argv[3] ?? '0,2').split(',').map(Number);
  const z = new Img(idx.length * 2 * 300, 350);
  z.rect(0, 0, z.w, z.h, BG);
  idx.forEach((i, k) => (['se', 'ne'] as const).forEach((v, vi) => z.blit(person2(LOOKS[i]!, 'idle', v, 0), (k * 2 + vi) * 300, 0, 6)));
  writeFileSync(join(preview, 'chibi2-big.png'), png(z));
} else if (mode === 'crop') {
  const [x0, y0, w, h] = process.argv.slice(3, 7).map(Number) as [number, number, number, number];
  const c = new Img(w, h);
  c.blit(sheet(), -x0, -y0);
  writeFileSync(join(preview, 'chibi2-crop.png'), png(c));
} else {
  const out = join(root, 'docs', 'art');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'chibi2-proto.png'), png(sheet()));
  const frames = Array.from({ length: 72 }, (_, t) => scene(t));
  writeFileSync(join(out, 'chibi2-proto.gif'), gif(frames, 4));
  process.stdout.write('chibi v2 sheet -> docs/art/chibi2-proto.png, docs/art/chibi2-proto.gif\n');
}
