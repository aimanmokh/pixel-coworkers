import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Sprite } from '../src/web/sprites/format';
import { FURNI_LOUNGE } from '../src/web/sprites/furni-lounge';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';
import { FURNI_WORK } from '../src/web/sprites/furni-work';
import { ANIM_IDS, ANIMS, bodyName, PEOPLE_SPRITES, type AnimId, type View } from '../src/web/sprites/people/index';
import { seatOffset } from '../src/web/people/anchors';
import { compose, type Grid } from '../src/web/people/compose';
import { face3q, FACE_COLOURS, type Expression, type FacePixel } from '../src/web/people/faces3q';
import { BOSS_LOOK, lookFor, type Build, type Look } from '../src/web/people/look';
import { PERSON_NAMING } from '../src/web/people/names';
import { gif, Img, png, text } from './sheet-lib';

/**
 * People sheet (docs/CHARACTERS.md, docs/CHIBI.md): composes people with the REAL runtime composer
 * (src/web/people/compose.ts + faces3q.ts) from the production library and writes
 * docs/art/people.png (lineup, team, builds, every animation in both views, faces, scale check
 * with the furni desk / chair / plant at 1x and 3x) and docs/art/people.gif (the scene, animated).
 * Usage: npx tsx scripts/people-sheet.ts            the sheet and the GIF
 *        npx tsx scripts/people-sheet.ts zoom [t]   assets-preview/people-zoom.png (scene at 4x)
 *        npx tsx scripts/people-sheet.ts crop x y w h   assets-preview/people-crop.png
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#e9dfcc';

/* ------------------------------------------------------------------ one person */

function gridInto(img: Img, g: Grid): void {
  g.forEach((row, y) => row.forEach((c, x) => c && img.put(x, y, c)));
}

function facePixels(img: Img, px: readonly FacePixel[], [hx, hy]: readonly [number, number], shade: string): void {
  for (const [x, y, k] of px) img.put(hx + x - 2, hy + y - 3, k === 's' ? shade : FACE_COLOURS[k]);
}

export function person(look: Look, anim: AnimId, view: View, frame: number, face?: Expression, blink = false): Img {
  const body = { name: bodyName(look.build, anim, view), anim, wanted: anim, view };
  const c = compose({ look, body, frame, naming: PERSON_NAMING, sprites: (n) => PEOPLE_SPRITES.get(n) });
  const img = new Img(24, 32);
  gridInto(img, c.under);
  const shown = face ?? ((ANIMS[anim].face as Expression | undefined) ?? 'neutral');
  const f = face3q(shown, blink, false, frame);
  if (view === 'se') facePixels(img, f.features, c.head, look.skin[1]);
  facePixels(img, f.marks, c.head, look.skin[1]);
  if (c.over) gridInto(img, c.over);
  return img;
}

/* ------------------------------------------------------------------ looks */

const LOOKS: readonly Look[] = Array.from({ length: 14 }, (_, i) => lookFor(`demo-${i * 7 + 3}`));
const LEAD = lookFor('lead-7', { kind: 'lead' });
/** A plain, high-contrast look for the animation strips. */
const PLAIN: Look = { ...lookFor('plain'), build: 'average', outfit: 'tee', hair: 'short', extras: [], skin: ['#f2c39b', '#d99a73'], hairColour: ['#4a2f27', '#2f1d19'], top: ['#5ea8f0', '#3a6fc0'], bottom: ['#3b4566', '#2a3049'], shoe: '#e8584f', key: 'plain-sheet' };
const TEAM: readonly (readonly [string, Look])[] = [
  ['LEAD', LEAD],
  ['EXPLORE', lookFor('hire-1', { kind: 'hire', type: 'Explore', team: LEAD.top[0] })],
  ['PLAN', lookFor('hire-2', { kind: 'hire', type: 'Plan', team: LEAD.top[0] })],
  ['REVIEWER', lookFor('hire-3', { kind: 'hire', type: 'code-reviewer', team: LEAD.top[0] })],
  ['GENERAL', lookFor('hire-4', { kind: 'hire', type: 'general-purpose', team: LEAD.top[0] })],
  ['BOSS', BOSS_LOOK],
];

/* ------------------------------------------------------------------ the scale scene */

const furni = (name: string): Sprite => {
  const s = [...FURNI_WORK.sprites, ...FURNI_LOUNGE.sprites].find((x) => x.name === name);
  if (!s) throw new Error(`missing furni ${name}`);
  return s;
};

function drawFurni(img: Img, name: string, frame: number, [x, y]: readonly [number, number]): void {
  const s = furni(name);
  s.frames[frame]!.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && img.put(x - s.anchor[0] + i, y - s.anchor[1] + j, FURNI_PALETTE[ch]!)));
}

type XY = readonly [number, number];
const O: XY = [96, 18];
const tile = (gx: number, gy: number): XY => [O[0] + (gx - gy) * 16, O[1] + (gx + gy) * 8];
const centre = (gx: number, gy: number): XY => [tile(gx, gy)[0], tile(gx, gy)[1] + 8];

function floor(img: Img, gw: number, gh: number): void {
  for (let gx = 0; gx < gw; gx++)
    for (let gy = 0; gy < gh; gy++) {
      const [nx, ny] = tile(gx, gy);
      for (let j = 0; j < 16; j++) {
        const half = j < 8 ? j * 2 + 1 : (15 - j) * 2 + 1;
        for (let i = -half; i < half; i++) img.put(nx + i, ny + j, (gx + gy) % 2 ? '#e2ae6c' : '#d9a462');
      }
    }
}

const frameAt = (anim: AnimId, tick: number, phase = 0): number => (Math.floor((tick * ANIMS[anim].fps) / 24) + phase) % ANIMS[anim].frames;

/** A person standing / sitting on a tile centre, drawn the way the game does (seat offset, mirror). */
function placed(img: Img, src: Img, anim: AnimId, [x, y]: XY, flip = false): () => void {
  const [sx, sy] = seatOffset(anim, flip);
  return () => img.blit(src, x + sx - (flip ? 11 : 12), y + sy - 31, 1, flip);
}

/** 24 ticks per second. Painter's order by depth (gx + gy) like the game. */
function scene(tick: number): Img {
  const img = new Img(208, 112);
  img.rect(0, 0, img.w, img.h, BG);
  floor(img, 5, 5);
  const blink = (o: number): boolean => (tick + o) % 72 > 68;
  const walked = ((tick % 96) / 96) * 3;
  const [wx, wy] = centre(0, 2);
  const items: (readonly [number, () => void])[] = [
    [1.9, () => drawFurni(img, 'iso-plant', 0, tile(0, 1))],
    [2.5, () => drawFurni(img, 'iso-desk', 2, tile(1, 0))],
    [3, placed(img, person(LEAD, 'sit-type', 'ne', frameAt('sit-type', tick)), 'sit-type', centre(2, 1))],
    [3.6, () => drawFurni(img, 'iso-chair', 0, tile(2, 1))],
    [3, placed(img, person(LOOKS[1]!, 'idle', 'se', frameAt('idle', tick), 'happy'), 'idle', centre(0, 3))],
    [6, placed(img, person(LOOKS[2]!, 'raise-hand', 'se', frameAt('raise-hand', tick)), 'raise-hand', centre(4, 2), true)],
    [6.2, () => drawFurni(img, 'iso-chair', 1, tile(2, 4))],
    [6.3, placed(img, person(LOOKS[3]!, 'sit-talk', 'se', frameAt('sit-talk', tick), undefined, blink(30)), 'sit-talk', centre(2, 4), true)],
    [7, placed(img, person(BOSS_LOOK, 'idle', 'se', frameAt('idle', tick, 1), undefined, blink(10)), 'idle', centre(4, 3))],
    [2 + walked, placed(img, person(LOOKS[4]!, 'walk', 'se', frameAt('walk', tick)), 'walk', [Math.round(wx + walked * 16), Math.round(wy + walked * 8)])],
  ];
  [...items].sort((p, q) => p[0] - q[0]).forEach(([, draw]) => draw());
  return img;
}

/* ------------------------------------------------------------------ sections */

interface Pen {
  readonly img: Img;
  y: number;
}

const title = (p: Pen, s: string): void => {
  text(p.img, s, 12, p.y, 3);
  p.y += 26;
};

function lineup(p: Pen): void {
  title(p, '1. LOOKS (LOOKFOR, IDLE SE 4X, NE 2X, 1X)');
  LOOKS.forEach((look, i) => p.img.blit(person(look, 'idle', 'se', 0), 12 + i * 82, p.y, 3));
  p.y += 100;
  LOOKS.forEach((look, i) => {
    p.img.blit(person(look, 'idle', 'ne', 0), 12 + i * 82, p.y, 2);
    p.img.blit(person(look, 'idle', 'se', 0), 64 + i * 82, p.y + 30, 1);
  });
  p.y += 74;
}

function team(p: Pen): void {
  title(p, '2. A TEAM (LEAD + HIRES IN THE TEAM HUE, LANYARDS, TYPE CUES) AND THE BOSS');
  TEAM.forEach(([label, look], i) => {
    p.img.blit(person(look, 'idle', 'se', 0), 12 + i * 160, p.y, 4);
    p.img.blit(person(look, 'idle', 'ne', 0), 112 + i * 160, p.y + 64, 2);
    text(p.img, label, 12 + i * 160, p.y + 132, 2);
  });
  p.y += 150;
}

function builds(p: Pen): void {
  title(p, '3. BUILDS: SLIM / AVERAGE / BROAD, SAME HEAD');
  (['slim', 'average', 'broad'] as Build[]).forEach((b, i) =>
    (['se', 'ne'] as const).forEach((v, vi) => p.img.blit(person({ ...LOOKS[0]!, build: b, key: `b-${b}` }, 'walk', v, 0), 12 + (i * 2 + vi) * 84, p.y, 3)),
  );
  p.y += 104;
}

function animations(p: Pen): void {
  title(p, `4. EVERY ANIMATION, SE THEN NE (2X): ${ANIM_IDS.length} ANIMS`);
  const look = PLAIN;
  for (const anim of ANIM_IDS) {
    const m = ANIMS[anim];
    text(p.img, `${anim.toUpperCase()} ${m.frames}F ${m.fps}FPS`, 12, p.y + 26, 2);
    const seated = anim.startsWith('sit') || anim === 'eat';
    (['se', 'ne'] as const).forEach((v, vi) => {
      for (let f = 0; f < m.frames; f++) p.img.blit(person(look, anim, v, f), 230 + vi * 450 + f * 52, p.y, 2);
    });
    void seated;
    p.y += 68;
  }
}

function faces(p: Pen): void {
  title(p, '5. FACES (6X AND 1X), CODE-DRAWN; NE SHOWS ONLY THE MARKS');
  const list: readonly (readonly [Expression, boolean])[] = [
    ['neutral', false], ['neutral', true], ['happy', false], ['focused', false], ['thinking', false], ['talking', false],
    ['worried', false], ['frustrated', false], ['surprised', false], ['tired', false], ['yawn', false], ['asleep', false],
  ];
  list.forEach(([face, blink], i) => {
    const look = i % 2 ? LOOKS[6]! : LEAD;
    const full = person(look, 'idle', 'se', 0, face, blink);
    const crop = new Img(18, 18);
    crop.blit(full, -3, -2);
    const x = 12 + (i % 6) * 190;
    const y = p.y + Math.floor(i / 6) * 140;
    p.img.blit(crop, x, y, 6);
    p.img.blit(full, x + 112, y + 76, 1);
    text(p.img, `${face.toUpperCase()}${blink ? ' BLINK' : ''}`, x, y + 112, 2);
  });
  p.y += 290;
}

function scale(p: Pen): void {
  title(p, '6. SCALE CHECK: FURNI DESK, CHAIRS, PLANT; SEATED AT THE GAME OFFSET (1X LEFT, 3X RIGHT)');
  const s = scene(0);
  p.img.blit(s, 12, p.y, 1);
  p.img.blit(s, 240, p.y, 3);
  p.y += 346;
}

function strip(p: Pen): void {
  title(p, '7. ANIMATED (ALSO DOCS/ART/PEOPLE.GIF): 8 FRAMES AT 2X, 1/12 S APART');
  for (let k = 0; k < 8; k++) {
    const crop = new Img(140, 92);
    crop.blit(scene(k * 2), -24, -8);
    p.img.blit(crop, 12 + (k % 4) * 290, p.y + Math.floor(k / 4) * 190, 2);
  }
  p.y += 384;
}

function sheet(): Img {
  const p: Pen = { img: new Img(1180, 4040), y: 12 };
  p.img.rect(0, 0, p.img.w, p.img.h, BG);
  title(p, 'BULLPEN PEOPLE - CHIBI LIBRARY (24X32, ANCHOR 12,31)');
  [lineup, team, builds, animations, faces, scale, strip].forEach((section) => section(p));
  if (p.y > p.img.h) throw new Error(`sheet too short: ${p.y}`);
  const trimmed = new Img(p.img.w, p.y + 12);
  trimmed.blit(p.img, 0, 0);
  return trimmed;
}

/* ------------------------------------------------------------------ main */

const mode = process.argv[2];
const preview = join(root, 'assets-preview');
mkdirSync(preview, { recursive: true });
if (mode === 'zoom') {
  const z = new Img(208 * 4, 112 * 4);
  z.blit(scene(Number(process.argv[3] ?? 0)), 0, 0, 4);
  writeFileSync(join(preview, 'people-zoom.png'), png(z));
} else if (mode === 'anim') {
  // assets-preview/people-anim.png: the named animations, both views, at 6x (art iteration)
  const anims = process.argv.slice(3) as AnimId[];
  const z = new Img(16 * 25 * 6, anims.length * 33 * 6);
  z.rect(0, 0, z.w, z.h, BG);
  anims.forEach((a, i) =>
    (['se', 'ne'] as const).forEach((v, vi) => {
      for (let f = 0; f < ANIMS[a].frames; f++) z.blit(person(PLAIN, a, v, f), (vi * 8 + f) * 25 * 6, i * 33 * 6, 6);
    }),
  );
  writeFileSync(join(preview, 'people-anim.png'), png(z));
} else if (mode === 'crop') {
  const [x0, y0, w, h] = process.argv.slice(3, 7).map(Number) as [number, number, number, number];
  const c = new Img(w, h);
  c.blit(sheet(), -x0, -y0);
  writeFileSync(join(preview, 'people-crop.png'), png(c));
} else {
  const out = join(root, 'docs', 'art');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'people.png'), png(sheet()));
  const frames = Array.from({ length: 96 }, (_, t) => {
    const big = new Img(208 * 2, 112 * 2);
    big.blit(scene(t), 0, 0, 2);
    return big;
  });
  writeFileSync(join(out, 'people.gif'), gif(frames, 4));
  process.stdout.write(`people sheet -> docs/art/people.png, docs/art/people.gif (${frames.length} frames)\n`);
}
