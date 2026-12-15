import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PersonMotion, type MotionInput } from '../src/web/anime/motion/person-motion';
import { suits, type HairId } from '../src/web/anime/hair/registry';
import { wearOutfit } from '../src/web/anime/looks';
import { RAMPS } from '../src/web/anime/outfits/colours';
import { pickOutfit } from '../src/web/anime/outfits/pick';
import type { TopId } from '../src/web/anime/outfits/tops';
import { windAt } from '../src/web/anime/motion/wind';
import { outlined, renderAnime } from '../src/web/anime/person';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { quantise } from '../src/web/anime/quantise';
import { ANIME_H, ANIME_STILL, ANIME_W, type AnimeLook } from '../src/web/anime/types';
import { gif, Img, png, text } from './sheet-lib';

/**
 * Moving previews of loose hair and clothes. Usage: npx tsx scripts/anime-motion-sheet.ts <folder> [scene...]
 * Writes a GIF and a frame strip (one row a person, left to right in time) per scene.
 */

const SIM_FPS = 60;
const GIF_FPS = 20;
const EVERY = SIM_FPS / GIF_FPS;
const WALK = 70;
const FLOOR = '#c9c2b4';

const [jacket, , ponytail, tudung, long] = ANIME_PRESETS as readonly AnimeLook[];
const CAST: readonly AnimeLook[] = [
  ponytail!,
  long!,
  tudung!,
  { ...long!, key: 'skirted', hair: 'curly', legs: 'skirt', extras: ['lanyard'], hairColours: ['b07a4e', '74462c', '50301f', '331c13'] },
  jacket!,
  ...([['dress', 'messy-bun'], ['baju-kurung', 'tudung'], ['bow-blouse', 'bob'], ['shirt-tie', 'neat'], ['baju-melayu', 'crew'], ['open-jacket', 'pixie']] as const).map(([top, hair]) => dressed(top, hair)),
  ...(['waves', 'low-tails', 'braid', 'shawl', 'wavy', 'bob'] as const).map((hair) => ({ ...(hair === 'wavy' ? jacket! : long!), key: hair, hair })),
];

/** Someone in a given top, with a lanyard where it goes. */
function dressed(top: TopId, hair: HairId): AnimeLook {
  const sex = suits(hair, 'm') ? 'm' : 'f';
  const base = { ...(sex === 'm' ? jacket! : ponytail!), hair, extras: [], key: top };
  const rolls = Array.from({ length: 500 }, (_, r) => pickOutfit({ seed: `${top}-${r}`, sex, hair, main: RAMPS.teal, needs: ['lanyard'] }));
  const found = rolls.find((o) => o.top === top) ?? Array.from({ length: 500 }, (_, r) => pickOutfit({ seed: `${top}-${r}`, sex, hair, main: RAMPS.teal })).find((o) => o.top === top);
  return wearOutfit(base, found!);
}

type Moment = Omit<MotionInput, 'x' | 'y'> & { readonly speed: number };
interface Scene {
  readonly seconds: number;
  readonly at: (t: number) => Moment;
}
const STAND: Moment = { body: 40, turn: 0, phase: null, seated: false, speed: 0 };
const walk = (t: number, body: number): Moment => ({ ...STAND, body, phase: ((t * WALK) / 32) % 1, speed: WALK });
const ease = (t: number, from: number, to: number, seconds: number): number => from + (to - from) * Math.min(1, Math.max(0, t / seconds)) ** 0.6;

const SCENES: Readonly<Record<string, Scene>> = {
  'walk-stop': { seconds: 5, at: (t) => (t < 0.6 || t > 3 ? { ...STAND, body: 90 } : walk(t, 90)) },
  'walk-away-turn': { seconds: 5, at: (t) => (t < 2 ? walk(t, 225) : t < 4 ? walk(t, ease(t - 2, 225, 45, 0.5)) : { ...STAND, body: 45 }) },
  'turn-round': { seconds: 5, at: (t) => ({ ...STAND, body: ease(t - 0.5, 0, 180, 0.4) + ease(t - 2.5, 0, 180, 0.4) }) },
  'head-whip': { seconds: 5, at: (t) => ({ ...STAND, body: 20, turn: ease(t - 0.5, 0, -75, 0.25) + ease(t - 2, 0, 140, 0.35) - ease(t - 3.5, 0, 65, 0.25) }) },
  sit: { seconds: 3.5, at: (t) => ({ ...STAND, seated: t > 0.7 && t < 2.4 }) },
  wind: { seconds: 8, at: (t) => ({ ...STAND, body: 30, wind: windAt(t * 3 + 10, 0.6) }) },
};

/** Every GIF frame of a scene for one person. */
function play(look: AnimeLook, scene: Scene): readonly Img[] {
  const motion = new PersonMotion();
  const out: Img[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < scene.seconds * SIM_FPS; i++) {
    const { speed, ...now } = scene.at(i / SIM_FPS);
    const way = (now.body * Math.PI) / 180;
    const far = speed / SIM_FPS;
    x += (far * (Math.cos(way) + Math.sin(way))) / Math.SQRT2;
    y += (far * (Math.cos(way) - Math.sin(way))) / Math.SQRT2;
    const values = motion.step(1 / SIM_FPS, { ...now, x, y });
    if (i % EVERY !== 0) continue;
    const state = quantise(look, { ...ANIME_STILL, body: now.body, turn: now.turn, phase: now.phase, pose: now.seated ? 'sit' : 'stand', ...values });
    const img = new Img(ANIME_W, ANIME_H);
    img.px.set(new Uint8Array(outlined(renderAnime(look, state)).data.buffer));
    out.push(img);
  }
  return out;
}

function main(): void {
  const [folder = 'docs/art', ...only] = process.argv.slice(2);
  const dir = resolve(folder);
  mkdirSync(dir, { recursive: true });
  for (const [name, scene] of Object.entries(SCENES)) {
    if (only.length > 0 && !only.includes(name)) continue;
    const rows = CAST.map((look) => play(look, scene));
    const frames = rows[0]!.map((_, t) => {
      const img = new Img(CAST.length * ANIME_W * 5, ANIME_H * 5);
      img.rect(0, 0, img.w, img.h, FLOOR);
      rows.forEach((row, i) => img.blit(row[t]!, i * ANIME_W * 5, 0, 5));
      return img;
    });
    writeFileSync(join(dir, `anime-motion-${name}.gif`), gif(frames, 100 / GIF_FPS));
    const picked = rows[0]!.map((_, t) => t).filter((t) => t % 4 === 0);
    const strip = new Img(picked.length * ANIME_W * 3, 12 + rows.length * ANIME_H * 3);
    strip.rect(0, 0, strip.w, strip.h, FLOOR);
    picked.forEach((t, i) => {
      text(strip, (t / GIF_FPS).toFixed(1), i * ANIME_W * 3 + 30, 3, 1);
      rows.forEach((row, j) => strip.blit(row[t]!, i * ANIME_W * 3, 12 + j * ANIME_H * 3, 3));
    });
    writeFileSync(join(dir, `anime-motion-${name}.png`), png(strip));
    process.stdout.write(`${join(dir, `anime-motion-${name}.gif`)}\n`);
  }
}

main();
