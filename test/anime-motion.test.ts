import { describe, expect, it } from 'vitest';
import { HAIR_IDS, hairStyle, suits } from '../src/web/anime/hair/registry';
import { CrowdMotion } from '../src/web/anime/motion/crowd';
import { NO_MOTION, PersonMotion, type MotionInput, type MotionValues } from '../src/web/anime/motion/person-motion';
import { windAt } from '../src/web/anime/motion/wind';
import { renderAnime } from '../src/web/anime/person';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { quantise } from '../src/web/anime/quantise';
import { ANIME_STILL, ANIME_W, type AnimeLook, type AnimeState } from '../src/web/anime/types';
import { pieces } from './anime-pieces';

const STAND: MotionInput = { x: 0, y: 0, body: 90, turn: 0, phase: null, seated: false };
/** `seconds` of walking to the right of the screen at the office's pace, then standing. */
function walkThenStop(fps: number, seconds: number, after: number): MotionValues[] {
  const m = new PersonMotion();
  const out: MotionValues[] = [];
  let far = 0;
  for (let i = 0; i < (seconds + after) * fps; i++) {
    const walking = i < seconds * fps;
    if (walking) far += 70 / fps;
    out.push(m.step(1 / fps, { ...STAND, x: far * Math.SQRT1_2, y: -far * Math.SQRT1_2, phase: walking ? (far / 32) % 1 : null }));
  }
  return out;
}
const changes = (all: readonly MotionValues[], key: keyof MotionValues): number => all.filter((v, i) => i > 0 && v[key] !== all[i - 1]![key]).length;

describe('the motion of loose things', () => {
  it('trails behind a walk, swings past on a stop, and settles at zero', () => {
    const all = walkThenStop(60, 2, 3);
    expect(all[119]!.hairSway).toBeLessThan(0);
    expect(Math.max(...all.slice(120).map((v) => v.hairSway))).toBeGreaterThan(0);
    expect(Math.max(...all.slice(120, 180).map((v) => v.dip))).toBe(1);
    expect(all.at(-1)).toEqual(NO_MOTION);
  });

  it('leans into a start and back on a stop', () => {
    const all = walkThenStop(60, 2, 2).map((v) => v.lean);
    expect(Math.max(...all.slice(0, 40))).toBe(1);
    expect(Math.min(...all.slice(120, 160))).toBe(-1);
  });

  it.each([10, 30, 144])('is steady and alike at %i frames a second', (fps) => {
    const end = walkThenStop(fps, 2, 3);
    for (const v of end) expect(Object.values(v).every((n) => Number.isInteger(n) && Math.abs(n) <= 3)).toBe(true);
    expect(end[2 * fps - 1]!.hairSway).toBeLessThan(0);
    expect(end.at(-1)).toEqual(NO_MOTION);
  });

  it('does not flicker', () => {
    const all = walkThenStop(60, 10, 0).slice(120);
    expect(changes(all, 'hairSway') / 8).toBeLessThan(6);
    expect(changes(all, 'clothSway') / 8).toBeLessThan(6);
    expect(changes(all, 'lean')).toBe(0);
  });

  it('throws the hair when the head whips round', () => {
    const m = new PersonMotion();
    const seen = Array.from({ length: 60 }, (_, i) => m.step(1 / 60, { ...STAND, body: 0, turn: Math.min(80, i * 8) }).hairSway);
    expect(Math.max(...seen.map(Math.abs))).toBeGreaterThanOrEqual(1);
  });

  it('is at rest after a pause or a jump, and turning past 0 degrees is no spin', () => {
    const m = new PersonMotion();
    for (let i = 0; i < 30; i++) m.step(1 / 60, { ...STAND, x: i });
    expect(m.step(5, { ...STAND, x: 40 })).toEqual(NO_MOTION);
    expect(m.step(1 / 60, { ...STAND, x: 400 })).toEqual(NO_MOTION);
    m.step(1 / 60, { ...STAND, x: 400, body: 359 });
    const still = Array.from({ length: 30 }, () => m.step(1 / 60, { ...STAND, x: 400, body: 1 }));
    expect(still.every((v) => v.hairSway === 0)).toBe(true);
  });

  it('gives zeros with reduced motion, and forgets who has left', () => {
    const crowd = new CrowdMotion();
    const run = (): MotionValues[] => Array.from({ length: 60 }, (_, i) => crowd.step('a', 1 / 60, { ...STAND, x: i, y: -i }));
    expect(run().some((v) => v.hairSway !== 0)).toBe(true);
    crowd.keep(new Set(['b']));
    expect(crowd.valuesFor('a')).toEqual(NO_MOTION);
    crowd.setReduced(true);
    expect(run().every((v) => v === NO_MOTION)).toBe(true);
  });

  it('blows harder in the rain and stays in range', () => {
    const at = Array.from({ length: 2000 }, (_, i) => i / 5);
    const mean = (rain: number): number => at.reduce((n, t) => n + Math.abs(windAt(t, rain)), 0) / at.length;
    expect(mean(1)).toBeGreaterThan(mean(0) * 1.5);
    for (const t of at) expect(Math.abs(windAt(t, 1))).toBeLessThan(2);
  });
});

const TURNS = Array.from({ length: 24 }, (_, i) => i * 15);
const SWAYS = [-3, -2, -1, 1, 2, 3];
/** Whether something is so near the edge of the frame that its outline is cut. */
const cutOff = (data: Uint32Array): boolean => data.some((c, i) => c !== 0 && (i % ANIME_W === 0 || i % ANIME_W === ANIME_W - 1 || i < ANIME_W));
const BONNY: AnimeLook = { ...ANIME_PRESETS[4]!, key: 'bonny', legs: 'skirt' };
/** Everyone's hair, on the approved six's bodies. */
const STYLED: readonly AnimeLook[] = HAIR_IDS.map((hair) => {
  const body = ANIME_PRESETS.find((p) => p.hair === hair) ?? ANIME_PRESETS[suits(hair, 'm') ? 0 : 4]!;
  return { ...body, key: hair, hair };
});
const PEOPLE = [...STYLED, BONNY];
const state = (over: Partial<AnimeState>): AnimeState => ({ ...ANIME_STILL, ...over });
/** Model row 10 to 14, where eyes and mouth are. */
/** The gold beads on locs swing with them. */
const BEAD = 0xff3aa9e0;
const FACE_ROWS = [15, 16, 17, 18];

describe('drawing loose things', () => {
  it('leaves out or zero look exactly alike', () => {
    for (const look of PEOPLE) for (const body of TURNS) expect(renderAnime(look, state({ body, ...NO_MOTION })).data).toEqual(renderAnime(look, state({ body })).data);
  });

  it.each(PEOPLE.map((p) => [p.key, p] as const))('%s keeps in one piece however things swing', (_, look) => {
    const loose = TURNS.flatMap((body) => SWAYS.flatMap((sway) => [0, 1].flatMap((up) => {
      const s = state({ body, hairSway: sway, clothSway: sway, hairLift: up, dip: up, dangle: Math.sign(sway) * 2, lean: -Math.sign(sway), phase: up ? 0.3 : null });
      const still = pieces(renderAnime(look, state({ body, phase: s.phase })).data);
      const now = renderAnime(look, s).data;
      return pieces(now) > still || cutOff(now) ? [`${body},${sway},${up}${cutOff(now) ? ' cut off' : ''}`] : [];
    })));
    expect(loose).toEqual([]);
  });

  it('never swings hair over an eye or the mouth', () => {
    const dyed = (look: AnimeLook): AnimeLook => ({ ...look, hairColours: ['010203', '010203', '010203', '010203'], trim: '010203' });
    for (const look of PEOPLE) {
      const top = look.sex === 'f' ? 1 : 0;
      for (const body of [0, 15, 30, 45, 60, 300, 330]) {
        const [rest, restDyed] = [look, dyed(look)].map((l) => renderAnime(l, state({ body })).data) as [Uint32Array, Uint32Array];
        for (const sway of SWAYS) {
          const [now, nowDyed] = [look, dyed(look)].map((l) => renderAnime(l, state({ body, hairSway: sway, clothSway: sway })).data) as [Uint32Array, Uint32Array];
          for (const y of FACE_ROWS) {
            for (let x = 8; x < 16; x++) {
              const at = (y + top) * ANIME_W + x;
              const bare = rest[at] !== 0 && rest[at] !== BEAD && rest[at] === restDyed[at];
              if (bare && now[at] !== nowDyed[at]) throw new Error(`${look.key} facing ${body}, sway ${sway}: hair at ${x},${y}`);
            }
          }
        }
      }
    }
  });

  it('moves the ends and never the roots', () => {
    for (const look of PEOPLE.filter((p) => hairStyle(p.hair).loose)) {
      const moved = [0, 90, 180, 270].filter((body) => {
        const rest = renderAnime(look, state({ body })).data;
        const now = renderAnime(look, state({ body, hairSway: 3, clothSway: 3 })).data;
        expect(now.slice(0, 8 * ANIME_W)).toEqual(rest.slice(0, 8 * ANIME_W));
        return now.join() !== rest.join();
      });
      expect(moved.length, look.key).toBeGreaterThan(1);
    }
  });

  it('only keeps apart what the person has', () => {
    const all = { hairSway: 1, hairLift: 1, clothSway: 2, dangle: 1, lean: 0, dip: 0 };
    expect(quantise(ANIME_PRESETS[5]!, state(all))).toMatchObject(NO_MOTION);
    expect(quantise(ANIME_PRESETS[3]!, state(all))).toMatchObject({ hairSway: 0, clothSway: 2 });
    expect(quantise({ ...ANIME_PRESETS[0]!, hair: 'shaved' }, state({ ...all, hairSway: 2 }))).toMatchObject({ hairSway: 0 });
    expect(quantise(ANIME_PRESETS[0]!, state(all))).toMatchObject({ clothSway: 0, dangle: 1 });
  });
});
