import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { HAIR_IDS, suits, type HairId } from '../src/web/anime/hair/registry';
import { outlined, renderAnime } from '../src/web/anime/person';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { ANIME_H, ANIME_STILL, ANIME_W, type AnimeExtra, type AnimeLook, type AnimeMood, type AnimePose, type AnimeState } from '../src/web/anime/types';
import { RAMPS, SCHEME_IDS } from '../src/web/anime/outfits/colours';
import { suitsTop } from '../src/web/anime/outfits/pairing';
import { pickOutfit } from '../src/web/anime/outfits/pick';
import { TOP_IDS, topOf, type TopId } from '../src/web/anime/outfits/tops';
import { animeLookFor, wearOutfit } from '../src/web/anime/looks';
import { BOSS_LOOK, lookFor, TEAM_HUES } from '../src/web/people/look';
import { Img, png, text } from './sheet-lib';

/**
 * Preview sheets of the anime people. Usage: npx tsx scripts/anime-sheet.ts <folder> [sheet...]
 * Writes angles, poses, moods, hairstyles, outfits, teams and a crowd as PNGs.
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

const WARES = TOP_IDS.filter((id) => !topOf(id).original);
const DRESSERS: Readonly<Record<'m' | 'f', readonly HairId[]>> = { m: ['crew', 'neat', 'curly', 'wavy', 'locs', 'side-fringe'], f: ['bob', 'braid', 'tudung', 'messy-bun', 'shawl', 'puff'] };

/** Every top on someone it suits, from all sides, walking, seated and busy. */
function outfits(sex: 'm' | 'f'): Img {
  const rows = WARES.filter((top) => topOf(top).sexes.includes(sex)).map((top, n) => {
    const hair = DRESSERS[sex].find((h, i) => i >= n % 6 && suitsTop(top, sex, h)) ?? DRESSERS[sex].find((h) => suitsTop(top, sex, h))!;
    const base = { ...ANIME_PRESETS[(n % 2) * (sex === 'm' ? 5 : 2) + (sex === 'm' ? 0 : 2)]!, sex, hair, extras: [], key: `${top}${sex}` };
    const rolls = Array.from({ length: 400 }, (_, r) => pickOutfit({ seed: `${top}-${r}`, sex, hair, main: RAMPS[SCHEME_IDS[(n * 5) % SCHEME_IDS.length]!] }));
    const look = wearOutfit(base, rolls.find((o) => o.top === top)!);
    const views: ReadonlyArray<Partial<AnimeState>> = [...[0, 45, 90, 135, 180, 270].map((body) => ({ body })), { body: 45, phase: 0.25 }, { body: 270, phase: 0.75, clothSway: 2, dangle: 1 }, { body: 45, pose: 'sit' }, { body: 45, pose: 'sit-type' }, { body: 45, pose: 'cheer' }, { body: 45, pose: 'drink' }, { body: 0, pose: 'read' }];
    return { label: top, cells: views.map((state) => ({ look, state })) };
  });
  return sheet(rows, 3);
}

/** The same clothes in four team colours. */
function teams(): Img {
  const tops: readonly TopId[] = ['hoodie', 'knit-vest', 'suit', 'cardigan', 'striped-tee', 'baju-kurung', 'open-jacket', 'apron', 'dungarees', 'raglan'];
  return sheet((['coral', 'sky', 'pink', 'leaf'] as const).map((hue) => ({
    label: hue,
    cells: tops.map((top, n) => {
      const person = animeLookFor(lookFor(`team-${n}`), n % 2 ? 'f' : 'm');
      const hair: HairId = n % 2 ? 'tudung' : 'neat';
      const worn = n % 2 && suitsTop(top, 'f', hair) ? hair : n % 2 ? 'bob' : hair;
      const [light, dark] = TEAM_HUES[hue].top.map((c) => c.slice(1)) as [string, string];
      const rolls = Array.from({ length: 400 }, (_, r) => pickOutfit({ seed: `${top}-${r}`, sex: person.sex, hair: worn, main: [light, light, dark] }));
      return { look: wearOutfit({ ...person, hair: worn }, rolls.find((o) => o.top === top) ?? rolls[0]!), state: { body: (n * 40) % 320 } };
    }),
  })));
}

function main(): void {
  const [folder = 'docs/art', ...only] = process.argv.slice(2);
  const dir = resolve(folder);
  mkdirSync(dir, { recursive: true });
  const half = Math.ceil(POSES.length / 2);
  const sheets: Readonly<Record<string, () => Img>> = { angles, 'poses-1': () => poses(POSES.slice(0, half)), 'poses-2': () => poses(POSES.slice(half)), moods, styles, crowd, worn, 'outfits-men': () => outfits('m'), 'outfits-women': () => outfits('f'), teams };
  for (const [name, make] of Object.entries(sheets)) {
    if (only.length > 0 && !only.includes(name)) continue;
    const file = join(dir, `anime-${name}.png`);
    writeFileSync(file, png(make()));
    process.stdout.write(`${file}\n`);
  }
}

main();
