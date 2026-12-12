import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { TRANSPARENT, validate, type Palette, type SpriteSet } from '../src/web/sprites/format';
import { CHAR_PROTO } from '../src/web/sprites/char-proto';
import { ANIMS, bodyName, frontName, HEAD, HIDDEN_BY_HAIR, headAt, hipAt, lowerName, neckAt, PEOPLE_SPRITES, PERSON_PALETTE, type AnimId, type Build, type View } from '../src/web/sprites/people/index';

/**
 * People library preview (M3). render-sprites.ts only scans the top level of src/web/sprites, so
 * this script validates and renders every set in src/web/sprites/people/ to
 * assets-preview/people-<file>.png, then (with no filter) writes the composed-look sheet
 * assets-preview/people-looks.png: a few looks composed layer by layer from the anchor tables across
 * every animation and view (the same algorithm the runtime composer should use), plus the anchor
 * table check (every body sprite has one HEAD entry per frame).
 * Usage: npx tsx scripts/people-sheet.ts [stem]
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src', 'web', 'sprites', 'people');
const outDir = join(root, 'assets-preview');
const SCALE = 4;
const GAP = 4;

const hex = (c: string): [number, number, number, number] => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) return [255, 0, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255];
};

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

export function png(w: number, h: number, rgba: Uint8Array): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function contact(set: SpriteSet, palette: Palette): Buffer {
  const rows = set.sprites.map((s) => ({ s, w: s.frames[0]?.[0]?.length ?? 0, h: s.frames[0]?.length ?? 0 }));
  const perRow = 4;
  // lay sprites out in a grid of `perRow` columns, each cell as wide as the widest sprite strip
  const cellW = Math.max(...rows.map((r) => (r.w * SCALE + GAP) * r.s.frames.length + GAP * 4));
  const lines: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += perRow) lines.push(rows.slice(i, i + perRow));
  const lineH = (l: typeof rows): number => Math.max(...l.map((r) => r.h * SCALE)) + GAP * 3;
  const width = cellW * perRow + GAP;
  const height = lines.reduce((n, l) => n + lineH(l), GAP);
  const px = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      px.set(((x >> 3) + (y >> 3)) % 2 === 0 ? [226, 214, 192, 255] : [214, 200, 176, 255], (y * width + x) * 4);
    }
  let oy = GAP;
  for (const line of lines) {
    line.forEach(({ s, w, h }, ci) => {
      s.frames.forEach((frame, fi) => {
        const ox = GAP + ci * cellW + fi * (w * SCALE + GAP);
        frame.forEach((row, ry) =>
          [...row].forEach((ch, rx) => {
            if (ch === TRANSPARENT) return;
            const [r, g, b, a] = hex(palette[ch] ?? '#ff00ff');
            for (let dy = 0; dy < SCALE; dy++)
              for (let dx = 0; dx < SCALE; dx++) {
                const i = ((oy + ry * SCALE + dy) * width + ox + rx * SCALE + dx) * 4;
                const al = a / 255;
                px[i] = Math.round(r * al + px[i]! * (1 - al));
                px[i + 1] = Math.round(g * al + px[i + 1]! * (1 - al));
                px[i + 2] = Math.round(b * al + px[i + 2]! * (1 - al));
              }
          }),
        );
        const [ax, ay] = s.anchor;
        const i = ((oy + Math.min(h * SCALE - 1, ay * SCALE)) * width + ox + Math.min(w * SCALE - 1, ax * SCALE)) * 4;
        px.set([255, 0, 0, 255], i);
      });
    });
    oy += lineH(line);
  }
  return png(width, height, px);
}

/** Pair check: both arrangements from poses-pair.ts, every frame, at 4x. */
function writePairs(dir: string): string {
  const S = 4;
  const scene = (draw: (img: Img) => void): Img => {
    const img = new Img(60, 52);
    img.fill([226, 214, 192, 255]);
    draw(img);
    return img;
  };
  const A = LOOKS[0]![1];
  const B = LOOKS[6]![1];
  const strips: Img[] = [];
  for (const [ga, gb] of [['hand-give', 'hand-receive'], ['high-five', 'high-five'], ['hand-receive', 'hand-give']] as const)
    for (let f = 0; f < 3; f++) {
      // arrangement A: se on (x, y), partner ne mirrored (nw) on (x + 1, y) = +16, +8
      strips.push(scene((img) => { img.blit(compose(A, ga, 'se', f), 6, 2, 1); img.blit(compose(B, gb, 'ne', f), 22, 10, 1, true); }));
      // arrangement B: se mirrored (sw) on (x, y), partner ne on (x, y + 1) = -16, +8
      strips.push(scene((img) => { img.blit(compose(A, ga, 'se', f), 30, 2, 1, true); img.blit(compose(B, gb, 'ne', f), 14, 10, 1); }));
    }
  const out = new Img(6 * 62 * S, 3 * 54 * S);
  out.fill([200, 190, 170, 255]);
  strips.forEach((st, i) => out.blit(st, (i % 6) * 62 * S, Math.floor(i / 6) * 54 * S, S));
  const file = join(dir, 'people-pairs.png');
  writeFileSync(file, png(out.w, out.h, out.px));
  return `pairs -> ${file}`;
}

/** `zoom <look indices, e.g. 0,2> <anim...>`: those looks and anims, both views, at 5x. */
function writeZoom(dir: string, lookIdx: string, anims: AnimId[]): string {
  const S = 5;
  const looks = lookIdx.split(',').map((i) => LOOKS[Number(i)]![1]);
  const rows = looks.length * 2;
  const cols = anims.reduce((n, a) => n + ANIMS[a].frames, 0);
  const img = new Img(cols * 25 * S + 8, rows * 41 * S + 8);
  img.fill([226, 214, 192, 255]);
  looks.forEach((look, li) =>
    (['se', 'ne'] as const).forEach((v, vi) => {
      let c = 0;
      for (const a of anims) for (let f = 0; f < ANIMS[a].frames; f++) img.blit(compose(look, a, v, f), 4 + c++ * 25 * S, 4 + (li * 2 + vi) * 41 * S, S);
    }),
  );
  const out = join(dir, 'people-zoom.png');
  writeFileSync(out, png(img.w, img.h, img.px));
  return out;
}

async function main(): Promise<void> {
  const only = process.argv[2];
  if (only === 'zoom') {
    process.stdout.write(`${writeZoom(outDir, process.argv[3] ?? '0', process.argv.slice(4) as AnimId[])}\n`);
    return;
  }
  mkdirSync(outDir, { recursive: true });
  let failures = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    if (only && (only === 'looks' || !file.includes(only))) continue;
    const mod = (await import(pathToFileURL(join(dir, file)).href)) as Record<string, unknown>;
    const set = Object.values(mod).find((v): v is SpriteSet => typeof v === 'object' && v !== null && 'sprites' in v && 'title' in v);
    if (!set) continue;
    const palette = set.palette!;
    const problems = validate(set, palette);
    const out = join(outDir, `people-${file.replace(/\.ts$/, '.png')}`);
    writeFileSync(out, contact(set, palette));
    process.stdout.write(`${file}: ${set.sprites.length} sprites -> ${out}${problems.length ? `\n  PROBLEMS:\n  ${problems.slice(0, 40).join('\n  ')}` : ' (valid)'}\n`);
    if (problems.length) failures++;
  }
  if (!only || only === 'looks') {
    for (const line of writeLooks(outDir)) process.stdout.write(`${line}\n`);
  }
  process.exit(failures || process.exitCode ? 1 : 0);
}

/* ------------------------------------------------------------------ composer (reference) */

type Pair = readonly [string, string];
type Outfit = 'tee' | 'shirt' | 'hoodie' | 'blazer' | 'skirt' | 'dress';
interface Look {
  readonly build: Build;
  readonly tall?: boolean;
  readonly outfit: Outfit;
  readonly hair: string;
  readonly extras: readonly string[];
  readonly skin: Pair;
  readonly hairC: Pair;
  readonly top: Pair;
  readonly bottom: Pair;
  readonly outer?: Pair;
  readonly accent?: string;
  readonly shoe?: string;
}

class Img {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h * 4);
  }
  put(x: number, y: number, c: string): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = hex(c);
    const i = (y * this.w + x) * 4;
    const al = a / 255;
    const da = this.px[i + 3]! / 255;
    const oa = al + da * (1 - al);
    const mix = (s: number, d: number): number => Math.round((s * al + d * da * (1 - al)) / (oa || 1));
    this.px[i] = mix(r, this.px[i]!);
    this.px[i + 1] = mix(g, this.px[i + 1]!);
    this.px[i + 2] = mix(b, this.px[i + 2]!);
    this.px[i + 3] = Math.round(oa * 255);
  }
  rows(map: readonly number[]): Img {
    const out = new Img(this.w, map.length);
    map.forEach((src, y) => src >= 0 && out.px.set(this.px.subarray(src * this.w * 4, (src + 1) * this.w * 4), y * this.w * 4));
    return out;
  }
  blit(src: Img, x: number, y: number, scale: number, mirror = false): void {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const k = (j * src.w + (mirror ? src.w - 1 - i : i)) * 4;
        if (src.px[k + 3] === 0) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const o = ((y + j * scale + dy) * this.w + x + i * scale + dx) * 4;
            if (o < 0 || o >= this.px.length) continue;
            this.px.set(src.px.subarray(k, k + 4), o);
          }
      }
  }
  fill(c: [number, number, number, number]): void {
    for (let i = 0; i < this.w * this.h; i++) this.px.set(c, i * 4);
  }
}

const PROTO = new Map(CHAR_PROTO.sprites.map((s) => [s.name, s]));
const range = (a: number, b: number): number[] => Array.from({ length: b - a }, (_, i) => a + i);

/** Draw sprite `name` frame `f` so that its anchor lands on (ax, ay). */
function layer(img: Img, name: string, f: number, [ax, ay]: readonly [number, number], colours: Record<string, string>, proto = false): void {
  const s = proto ? PROTO.get(name) : PEOPLE_SPRITES.get(name);
  if (!s) throw new Error(`missing sprite ${name}`);
  const frame = s.frames[f % s.frames.length]!;
  frame.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== '.') img.put(ax - s.anchor[0] + x, ay - s.anchor[1] + y, colours[ch] ?? PERSON_PALETTE[ch]!);
    }),
  );
}

export function compose(look: Look, anim: AnimId, view: View, f: number): Img {
  const img = new Img(24, 40);
  const meta = ANIMS[anim];
  const body = bodyName(look.build, anim, view);
  const outer = look.outer ?? ['#3b4566', '#2a3049'];
  const skirted = look.outfit === 'skirt' || look.outfit === 'dress';
  const legs: Pair = skirted ? look.skin : look.bottom;
  const base: Record<string, string> = {
    S: look.skin[0], s: look.skin[1], H: look.hairC[0], h: look.hairC[1], T: look.top[0], t: look.top[1], P: legs[0], p: legs[1],
    B: look.shoe ?? '#2a2233', J: outer[0], j: outer[1], A: look.accent ?? '#e8584f', Y: look.skin[0], Z: look.skin[1],
  };
  const bodyC = { ...base };
  if (look.outfit === 'shirt' || look.outfit === 'hoodie') Object.assign(bodyC, { Y: look.top[0], Z: look.top[1] });
  if (look.outfit === 'blazer') Object.assign(bodyC, { T: outer[0], t: outer[1], Y: outer[0], Z: outer[1] });
  const head = headAt(body, f);
  const neck = neckAt(body, f);
  const front = PEOPLE_SPRITES.has(frontName(body)) ? frontName(body) : undefined;
  const has = (e: string): boolean => look.extras.includes(e);

  layer(img, body, f, [12, 39], bodyC);
  if (skirted) layer(img, lowerName(look.build, anim, view), f, hipAt(body, f), { ...base, J: look.outfit === 'dress' ? look.top[0] : look.bottom[0], j: look.outfit === 'dress' ? look.top[1] : look.bottom[1] });
  layer(img, `person-top-${skirted ? 'tee' : look.outfit}-${view}`, 0, neck, base);
  if (has('tie') && view === 'se') layer(img, 'person-acc-tie-se', 0, neck, base);
  if (has('pen') && view === 'se') layer(img, 'person-acc-pen-se', 0, neck, base);
  if (has('lanyard')) layer(img, `person-acc-lanyard-${view}`, 0, neck, base);
  if (front && meta.frontZ === 'torso') layer(img, front, f, [12, 39], bodyC);
  if (has('beard')) layer(img, `person-acc-beard-${view}`, 0, head, base);
  if (look.hair !== 'bald') layer(img, `person-hair-${look.hair}-${view}`, 0, head, base);
  if (has('glasses') && !(view === 'ne' && HIDDEN_BY_HAIR['person-acc-glasses-ne']!.includes(look.hair))) layer(img, `person-acc-glasses-${view}`, 0, head, base);
  if (view === 'se') layer(img, `proto-face-${meta.face ?? 'neutral'}`, meta.face === 'talking' ? f : 0, head, base, true);
  if (has('headphones')) layer(img, `person-acc-headphones-${view}`, 0, head, base);
  if (has('cap')) layer(img, `person-acc-cap-${view}`, 0, head, base);
  if (has('pencil')) layer(img, `person-acc-pencil-${view}`, 0, head, base);
  if (front && meta.frontZ === 'face') layer(img, front, f, [12, 39], bodyC);
  return look.tall ? img.rows([...range(2, 34), 33, 33, ...range(34, 40)]) : img;
}

const LOOKS: ReadonlyArray<readonly [string, Look]> = [
  ['tee/curly/hp', { build: 'average', outfit: 'tee', hair: 'curly', extras: ['headphones'], skin: ['#9a6440', '#744528'], hairC: ['#3a2f3a', '#1f1823'], top: ['#ffd86b', '#e0a83a'], bottom: ['#4a535f', '#30363f'], accent: '#3fb8a5' }],
  ['shirt/tudung/gl', { build: 'slim', outfit: 'shirt', hair: 'tudung', extras: ['glasses', 'pen', 'lanyard'], skin: ['#e0a374', '#bf7f52'], hairC: ['#d9c6ff', '#a98bea'], top: ['#fbf6ee', '#d6c8b0'], bottom: ['#3b4566', '#2a3049'], accent: '#3fb8a5' }],
  ['hoodie/beard', { build: 'broad', tall: true, outfit: 'hoodie', hair: 'buzz', extras: ['beard'], skin: ['#f2c39b', '#d99a73'], hairC: ['#7a4a2c', '#55321d'], top: ['#6fc25a', '#3e8a43'], bottom: ['#4a6fa5', '#34507c'], shoe: '#e9edf1' }],
  ['dress/ponytail', { build: 'slim', outfit: 'dress', hair: 'ponytail', extras: [], skin: ['#ffdcc2', '#eab08e'], hairC: ['#b0532f', '#7f3820'], top: ['#ff9b8a', '#e8584f'], bottom: ['#2e3440', '#1d2129'] }],
  ['boss', { build: 'average', tall: true, outfit: 'blazer', hair: 'swept', extras: ['tie'], skin: ['#e0a374', '#bf7f52'], hairC: ['#d8d2ca', '#a39b92'], top: ['#f4f6f8', '#b5bfca'], bottom: ['#2e3440', '#1d2129'], outer: ['#8c5638', '#5e3824'], accent: '#f0b43c', shoe: '#8a5a2e' }],
  ['skirt/long/cap', { build: 'broad', outfit: 'skirt', hair: 'long', extras: ['cap'], skin: ['#6e4630', '#4e2f20'], hairC: ['#3a2f3a', '#1f1823'], top: ['#a98bea', '#7458b8'], bottom: ['#8a5a2e', '#5f3c1e'], accent: '#5ea8f0' }],
  ['shirt/bob/pencil', { build: 'average', outfit: 'shirt', hair: 'bob', extras: ['pencil', 'lanyard'], skin: ['#c48557', '#9c6239'], hairC: ['#4a2f27', '#2f1d19'], top: ['#8fe3d2', '#3fb8a5'], bottom: ['#c2b292', '#958568'], accent: '#3fb8a5' }],
  ['tee/bun', { build: 'slim', outfit: 'tee', hair: 'bun', extras: ['glasses'], skin: ['#f2c39b', '#d99a73'], hairC: ['#e8c36a', '#c0953f'], top: ['#f28bb0', '#c45a86'], bottom: ['#4a6fa5', '#34507c'] }],
];

/** Checks the anchor tables against the sprites: one HEAD entry per frame for every body sprite. */
function checkAnchors(): string[] {
  const problems: string[] = [];
  const bodies = [...PEOPLE_SPRITES.keys()].filter((n) => /^person-(slim|average|broad)-/.test(n) && !n.endsWith('-front'));
  for (const n of bodies) {
    const s = PEOPLE_SPRITES.get(n)!;
    const t = HEAD[n];
    if (!t) problems.push(`${n}: no HEAD entry`);
    else if (t.length !== s.frames.length) problems.push(`${n}: ${t.length} HEAD entries for ${s.frames.length} frames`);
  }
  for (const n of Object.keys(HEAD)) if (!PEOPLE_SPRITES.has(n)) problems.push(`HEAD entry without sprite: ${n}`);
  for (const [anim, m] of Object.entries(ANIMS))
    for (const v of m.views)
      for (const b of ['slim', 'average', 'broad'] as const) {
        const n = bodyName(b, anim as AnimId, v);
        if (!PEOPLE_SPRITES.has(n)) problems.push(`missing body ${n}`);
        else if (PEOPLE_SPRITES.get(n)!.frames.length !== m.frames) problems.push(`${n}: frames != ANIMS.${anim}.frames`);
        const lower = lowerName(b, anim as AnimId, v);
        if (!PEOPLE_SPRITES.has(lower)) problems.push(`missing lower ${lower}`);
      }
  return problems;
}

function writeLooks(dir: string): string[] {
  const S = 2;
  const all = Object.keys(ANIMS) as AnimId[];
  // three sheets so each stays readable: core + stand gestures, props, seated + pairs
  const groups: AnimId[][] = [all.slice(0, 10), all.slice(10, 20), all.slice(20)];
  const cell = 26 * S;
  const views: View[] = ['se', 'ne'];
  const lines: string[] = [];
  groups.forEach((anims, gi) => {
    const cols = anims.reduce((n, a) => n + ANIMS[a].frames, 0);
    const img = new Img(cols * cell + 8, LOOKS.length * views.length * 42 * S + 8);
    img.fill([226, 214, 192, 255]);
    LOOKS.forEach(([, look], li) =>
      views.forEach((v, vi) => {
        let c = 0;
        for (const a of anims) {
          for (let f = 0; f < ANIMS[a].frames; f++) img.blit(compose(look, a, v, f), 4 + (c + f) * cell, 4 + (li * 2 + vi) * 42 * S, S);
          c += ANIMS[a].frames;
        }
      }),
    );
    const out = join(dir, `people-looks-${gi + 1}.png`);
    writeFileSync(out, png(img.w, img.h, img.px));
    lines.push(`looks ${gi + 1}: ${anims.join(', ')} -> ${out}`);
  });
  lines.push(writePairs(dir));
  const problems = checkAnchors();
  lines.push(problems.length ? `ANCHOR PROBLEMS:\n  ${problems.join('\n  ')}` : 'anchors: every body sprite has one HEAD entry per frame (ok)');
  if (problems.length) process.exitCode = 1;
  return lines;
}

await main();
