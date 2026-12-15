import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { outlined, renderAnime } from '../src/web/anime/person';
import type { PixelGrid } from '../src/web/anime/pixels';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { ANIME_STILL, ANIME_W, type AnimeMouth, type AnimeState } from '../src/web/anime/types';

/**
 * The approved characters were drawn by a Python prototype. The fixture holds a short hash of its
 * frames for every combination of each group's axes (the last axis runs fastest), and a few whole
 * frames to look at when something differs.
 */

interface Args {
  readonly i: number;
  readonly deg: number;
  readonly phase?: number | null;
  readonly face?: 'closed' | 'half' | 'open' | 'blink';
  readonly pose?: AnimeState['pose'];
  readonly tick?: number;
  readonly turn?: number;
  readonly glance?: AnimeState['glance'];
  readonly mood?: AnimeState['mood'];
  readonly nod?: number;
  readonly tilt?: number;
}
interface Fixture {
  readonly groups: Readonly<Record<string, { readonly axes: Readonly<Record<string, readonly unknown[]>>; readonly hashes: string }>>;
  readonly full: ReadonlyArray<{ readonly args: Args; readonly outline: boolean; readonly palette: readonly string[]; readonly rows: readonly string[] }>;
}
const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/anime-parity.json', import.meta.url), 'utf8')) as Fixture;
const HASH = 6;

const faceAway = (a: Args): boolean => {
  const head = ((a.deg + (a.turn ?? 0)) * Math.PI) / 180;
  return Math.cos(head) < -0.2 && Math.abs(Math.sin(head)) > 0.34;
};

/** Where the port is different on purpose. */
const EXCEPTIONS: ReadonlyArray<{ readonly why: string; readonly applies: (a: Args, hash: string) => boolean }> = [
  { why: 'the prototype crashes on a one-column eye that looks straight at the viewer', applies: (_, hash) => hash === '------' },
  { why: 'nodding while facing away rubbed out the shoulders', applies: (a) => (a.nod ?? 0) > 0 && !a.tilt && faceAway(a) },
];

function stateOf(a: Args): AnimeState {
  const face = a.face ?? 'closed';
  const mouth: AnimeMouth = face === 'blink' ? 'closed' : face;
  return {
    ...ANIME_STILL, body: a.deg, turn: a.turn ?? 0, glance: a.glance ?? null, blink: face === 'blink', mouth, mood: a.mood ?? null,
    pose: a.pose ?? 'stand', phase: a.phase ?? null, tick: a.tick ?? 0, nod: a.nod ?? 0, tilt: a.tilt ?? 0,
  };
}

const render = (a: Args): PixelGrid => withRedSigns(renderAnime(ANIME_PRESETS[a.i]!, stateOf(a)), a.mood ?? null);
const ICON_LEFT = 18;
/** The prototype's surprise, anger and "no" signs were alarm red, which means an error in the office. */
const RED = 0xff5d5dff;
const SIGN_INKS: Readonly<Record<string, readonly number[]>> = { surprised: [0xffffffff, 0xffffb26f], angry: [0xffa66ae8], no: [0xffa66ae8] };
function withRedSigns(g: PixelGrid, mood: AnimeState['mood']): PixelGrid {
  const inks = mood ? SIGN_INKS[mood] : undefined;
  if (inks) g.data.forEach((c, i) => inks.includes(c) && i % ANIME_W >= ICON_LEFT && (g.data[i] = RED));
  return g;
}

const hashOf = (g: PixelGrid): string => createHash('sha1').update(new Uint8Array(g.data.buffer)).digest('hex').slice(0, HASH);

function combinations(axes: Readonly<Record<string, readonly unknown[]>>): readonly Args[] {
  return Object.entries(axes).reduce<ReadonlyArray<Record<string, unknown>>>((all, [name, values]) => all.flatMap((a) => values.map((v) => ({ ...a, [name]: v }))), [{}]) as unknown as readonly Args[];
}

function textOf(g: PixelGrid, palette: readonly string[]): string[] {
  const cell = (c: number): string => {
    if (c === 0) return '.';
    const hex = [c & 255, (c >> 8) & 255, (c >> 16) & 255].map((v) => v.toString(16).padStart(2, '0')).join('');
    const i = palette.indexOf(hex);
    return i < 0 ? '?' : String.fromCharCode(46 + i);
  };
  return Array.from({ length: g.data.length / ANIME_W }, (_, y) => [...g.data.slice(y * ANIME_W, (y + 1) * ANIME_W)].map(cell).join(''));
}

describe('anime people match the approved prototype', () => {
  it.each(FIXTURE.full.map((f) => [`${JSON.stringify(f.args)}${f.outline ? ' outlined' : ''}`, f] as const))('frame %s', (_, f) => {
    const grid = render(f.args);
    expect(textOf(f.outline ? outlined(grid) : grid, f.palette)).toEqual(f.rows);
  });

  it.each(Object.entries(FIXTURE.groups))('every frame of %s', (_, { axes, hashes }) => {
    const all = combinations(axes);
    expect(hashes.length).toBe(all.length * HASH);
    const wrong = all.filter((a, n) => {
      const want = hashes.slice(n * HASH, (n + 1) * HASH);
      return hashOf(render(a)) !== want && !EXCEPTIONS.some((e) => e.applies(a, want));
    });
    expect(wrong.slice(0, 12).map((a) => JSON.stringify(a)), `${wrong.length} of ${all.length} differ`).toEqual([]);
  });

  it('keeps the shoulders when someone facing away nods', () => {
    const painted = (a: Args, y: number): number => textOf(render(a), [])[y]!.replaceAll('.', '').length;
    for (const nod of [1, 2]) expect(painted({ i: 0, deg: 150, nod }, 21)).toBeGreaterThanOrEqual(painted({ i: 0, deg: 150 }, 21));
  });
});
