import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { HAIR_IDS, suits } from '../src/web/anime/hair/registry';
import { outlined, renderAnime } from '../src/web/anime/person';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { ANIME_H, ANIME_STILL, ANIME_W, type AnimeExtra, type AnimeLook, type AnimeMood, type AnimePose, type AnimeState } from '../src/web/anime/types';
import { animeLookFor } from '../src/web/anime/looks';
import { BOSS_LOOK, lookFor } from '../src/web/people/look';
import { Img, png, text } from './sheet-lib';

/**
 * Preview sheets of the anime people. Usage: npx tsx scripts/anime-sheet.ts <folder>
 * Writes angles, poses, moods, hairstyles and a crowd as PNGs.
 */

const SCALE = 4;
const GAP = 4;
const FLOOR = '#c9c2b4';
const LABEL = 64;

interface Cell {
  readonly look: AnimeLook;
  readonly state: Partial<AnimeState>;
}

function figure(cell: Cell): Img {
  const img = new Img(ANIME_W, ANIME_H);
  img.px.set(new Uint8Array(outlined(renderAnime(cell.look, { ...ANIME_STILL, ...cell.state })).data.buffer));
  return img;
}

function sheet(rows: ReadonlyArray<{ readonly label: string; readonly cells: readonly Cell[] }>, scale = SCALE): Img {
  const cols = Math.max(...rows.map((r) => r.cells.length));
  const cw = ANIME_W * scale + GAP;
  const ch = ANIME_H * scale + GAP;
  const out = new Img(LABEL + cols * cw, rows.length * ch);
  out.rect(0, 0, out.w, out.h, FLOOR);
  rows.forEach((row, j) => {
    text(out, row.label, 4, j * ch + ch / 2, 1);
    row.cells.forEach((cell, i) => out.blit(figure(cell), LABEL + i * cw, j * ch, scale));
  });
  return out;
}

const ANGLES = Array.from({ length: 12 }, (_, i) => i * 30);
const POSES: readonly AnimePose[] = [
  'stand', 'sit', 'type', 'sit-type', 'hand', 'sit-hand', 'cheer', 'phone', 'sit-phone', 'drink', 'sit-drink', 'eat', 'sit-eat', 'read', 'sit-read', 'carry',
  'hold-paper', 'point', 'write-board', 'give', 'bow', 'stretch', 'facepalm', 'sit-facepalm', 'think-chin', 'sit-think', 'pingpong', 'pet',
];
const MOODS: readonly AnimeMood[] = ['happy', 'laugh', 'excited', 'wink', 'shy', 'love', 'surprised', 'think', 'worried', 'sad', 'angry', 'sleepy', 'sleep', 'no', 'yes', 'huh'];

const angles = (): Img => sheet(ANIME_PRESETS.map((look) => ({ label: look.hair, cells: ANGLES.map((body) => ({ look, state: { body } })) })));

function poses(list: readonly AnimePose[]): Img {
  const who = [ANIME_PRESETS[0]!, ANIME_PRESETS[2]!, ANIME_PRESETS[5]!];
  return sheet(list.map((pose) => ({ label: pose, cells: [0, 45, 90, 135, 180, 225, 315].flatMap((body, n) => [{ look: who[n % 3]!, state: { pose, body } }, { look: who[(n + 1) % 3]!, state: { pose, body, tick: 2 } }]) })), 3);
}

const moods = (): Img => sheet(MOODS.map((mood) => ({ label: mood, cells: ANIME_PRESETS.flatMap((look, i) => [{ look, state: { mood, body: 0 } }, { look, state: { mood, body: i % 2 ? 45 : 90 } }]) })), 2);

function styles(): Img {
  return sheet(HAIR_IDS.flatMap((hair) => (['m', 'f'] as const).filter((sex) => suits(hair, sex)).map((sex) => {
    const base = ANIME_PRESETS.find((p) => p.hair === hair) ?? ANIME_PRESETS[sex === 'm' ? 0 : 4]!;
    return { label: `${hair} ${sex}`, cells: ANGLES.map((body, seed) => ({ look: { ...base, key: `${hair}-${sex}-${seed}`, hair, sex, seed }, state: { body } })) };
  })));
}

const ROLES = [{ kind: 'none' }, { kind: 'lead' }, { kind: 'hire', type: 'Explore', team: '#3fb8a5' }, { kind: 'hire', type: 'Plan', team: '#ff9b8a' }, { kind: 'hire', type: 'code-reviewer', team: '#5ea8f0' }] as const;

function crowd(): Img {
  const people = Array.from({ length: 40 }, (_, i) => animeLookFor(i === 0 ? BOSS_LOOK : lookFor(`person-${i * 7919}`, ROLES[i % ROLES.length]), i % 2 ? 'f' : 'm'));
  const rows = [0, 10, 20, 30].flatMap((from) => [20, 135].map((body) => ({ label: `${from + 1}+`, cells: people.slice(from, from + 10).map((look) => ({ look, state: { body } })) })));
  return sheet(rows);
}

function worn(): Img {
  const extras: ReadonlyArray<readonly AnimeExtra[]> = [['glasses'], ['cap'], ['headphones'], ['beard'], ['tie', 'glasses', 'beard'], ['lanyard', 'headphones']];
  const rows = extras.flatMap((worn) => ANIME_PRESETS.filter((p) => p.sex === 'm' || !worn.includes('beard')).slice(0, 4).map((base) => ({
    label: worn.join(' '),
    cells: ANGLES.map((body) => ({ look: { ...base, key: `${base.key}-${worn.join()}`, extras: worn, accent: 'f0b43c' }, state: { body } })),
  })));
  const tools = (['pencil', 'pen'] as const).map((tool, i) => ({ label: tool, cells: ANGLES.map((body) => ({ look: { ...ANIME_PRESETS[i * 5]!, key: tool, tool }, state: { body } })) }));
  return sheet([...rows, ...tools], 3);
}

function main(): void {
  const dir = resolve(process.argv[2] ?? 'docs/art');
  mkdirSync(dir, { recursive: true });
  const half = Math.ceil(POSES.length / 2);
  const sheets: Readonly<Record<string, () => Img>> = { angles, 'poses-1': () => poses(POSES.slice(0, half)), 'poses-2': () => poses(POSES.slice(half)), moods, styles, crowd, worn };
  for (const [name, make] of Object.entries(sheets)) {
    const file = join(dir, `anime-${name}.png`);
    writeFileSync(file, png(make()));
    process.stdout.write(`${file}\n`);
  }
}

main();
