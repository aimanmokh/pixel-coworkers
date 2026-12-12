import { describe, expect, it } from 'vitest';
import { hasArtAnchors, SEAT_OFFSET, seatOffset } from '../src/web/people/anchors';
import { compose, FRAME_H, FRAME_W, recolorsFor, type Grid, type SpriteLookup } from '../src/web/people/compose';
import { face3q } from '../src/web/people/faces3q';
import { BOSS_LOOK, lookFor, TEAM_HUES, type Look } from '../src/web/people/look';
import { PERSON_NAMING } from '../src/web/people/names';
import { resolveBody } from '../src/web/people/poses';
import type { Pose } from '../src/web/person';
import { SPRITES } from '../src/web/sprites/index';
import { ANIM_IDS, ANIMS, bodyName, FEET, HEAD, headAt, hipAt, markerAt, neckAt, NECK, NECK_OFFSET, PEOPLE_SPRITES } from '../src/web/sprites/people/index';

const prod: SpriteLookup = (n) => PEOPLE_SPRITES.get(n);
const hasProd = (n: string): boolean => PEOPLE_SPRITES.has(n);
const pose = (p: Partial<Pose> = {}): Pose => ({ dir: 'right', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, ...p });
const ARMS = ['down', 'swing', 'type', 'raise', 'cheer', 'chin', 'facepalm', 'hold', 'reach', 'write', 'phone', 'cup', 'box', 'folder'] as const;
const topRow = (g: Grid): number => g.findIndex((row) => row.some(Boolean));
const count = (g: Grid, colour: string): number => g.flat().filter((c) => c === colour).length;

function run(look: Look, p: Pose = pose(), view: 'se' | 'ne' = 'se', frame = 0, raiseHand = false): ReturnType<typeof compose> {
  const body = resolveBody(p, view, look.build, PERSON_NAMING, hasProd)!;
  return compose({ look, body, frame, naming: PERSON_NAMING, sprites: prod, raiseHand });
}

/** Whole-library sweeps take about 2 s alone and several times that on a busy machine. */
const LIBRARY_SWEEP_MS = 30_000;

describe('the chibi anchor contract', () => {
  it('uses a 24x32 frame with the feet at (12, 31)', () => {
    expect([FRAME_W, FRAME_H]).toEqual([24, 32]);
    expect(FEET).toEqual([12, 31]);
    for (const s of PEOPLE_SPRITES.values()) if (/^person-(slim|average|broad)-/.test(s.name)) expect(s.anchor).toEqual([12, 31]);
  });
  it('rests the head box at (5, 5) with the neck at head + (7, 12) and the hip at (12, 24)', () => {
    const idle = bodyName('average', 'idle', 'se');
    expect(headAt(idle, 0)).toEqual([5, 5]);
    expect(NECK_OFFSET).toEqual([7, 12]);
    expect(neckAt(idle, 0)).toEqual([12, 17]);
    expect(hipAt(idle, 0)).toEqual([12, 24]);
    expect(headAt(bodyName('broad', 'sit', 'ne'), 0)).toEqual([5, 5]);
  });
  it('has one HEAD, NECK and HIP entry per frame for every body, every build and view', () => {
    for (const anim of ANIM_IDS)
      for (const b of ['slim', 'average', 'broad'] as const)
        for (const v of ['se', 'ne'] as const) {
          const n = bodyName(b, anim, v);
          const s = PEOPLE_SPRITES.get(n)!;
          expect(s, n).toBeDefined();
          expect(s.frames.length, n).toBe(ANIMS[anim].frames);
          expect(HEAD[n]!.length, n).toBe(s.frames.length);
          expect(NECK[n]!.length, n).toBe(s.frames.length);
        }
  });
  it('bobs the walk: squash frames sink the head 2 px, up frames lift the body 1 px', () => {
    const walk = bodyName('average', 'walk', 'se');
    expect(HEAD[walk]!.map(([, y]) => y)).toEqual([5, 7, 5, 4, 5, 7, 5, 4]);
    expect(hipAt(walk, 3)).toEqual([12, 23]);
  });
  it('moves the head alone for the nod and the sleeping head, the neck stays', () => {
    const nod = bodyName('average', 'nod', 'se');
    expect(headAt(nod, 1)[1] - headAt(nod, 0)[1]).toBe(1);
    expect(neckAt(nod, 1)).toEqual(neckAt(nod, 0));
    const sleep = bodyName('average', 'sit-sleep', 'se');
    expect(headAt(sleep, 0)[1]).toBeGreaterThan(8);
    expect(neckAt(sleep, 0)).toEqual([12, 17]);
  });
  it('puts the needs-you marker above the head', () => {
    for (const v of ['se', 'ne'] as const) expect(markerAt('average', 'raise-hand', v, 0)[1]).toBeLessThan(headAt(bodyName('average', 'raise-hand', v), 0)[1]);
  });
});

describe('seated offset', () => {
  it('applies only to seated postures and mirrors its x with the sprite', () => {
    expect(seatOffset('idle', false)).toEqual([0, 0]);
    expect(seatOffset('walk', true)).toEqual([0, 0]);
    expect(seatOffset('sit-type', false)).toEqual(SEAT_OFFSET);
    expect(seatOffset('sit', true)).toEqual([-SEAT_OFFSET[0], SEAT_OFFSET[1]]);
    expect(seatOffset('sit-sleep', false)).toEqual(SEAT_OFFSET);
  });
  it('seats the hips at the height they have standing, so chairs need no art change', () => {
    expect(hipAt(bodyName('average', 'sit', 'se'), 0)).toEqual(hipAt(bodyName('average', 'idle', 'se'), 0));
  });
});

describe('composer against the production library', () => {
  it('finds real art in the facing view for every game pose', () => {
    const look = lookFor('p', { kind: 'lead' });
    for (const seated of [false, true])
      for (const arms of ARMS)
        for (const view of ['se', 'ne'] as const) {
          const body = resolveBody(pose({ seated, arms, dir: view === 'se' ? 'right' : 'up' }), view, look.build, PERSON_NAMING, hasProd)!;
          expect(body.view).toBe(view);
          expect(body.name.startsWith(`person-${look.build}-`)).toBe(true);
          if (seated) expect(body.anim.startsWith('sit') || body.anim === 'eat').toBe(true);
        }
  });
  it('composes every look, pose and frame without unknown colours', () => {
    for (let i = 0; i < 60; i++) {
      const look = lookFor(`prod-${i}`, i % 2 ? { kind: 'lead' } : { kind: 'hire', type: ['Explore', 'Plan', 'code-reviewer'][i % 3]!, team: TEAM_HUES.sky.top[0] });
      for (const arms of ARMS)
        for (const view of ['se', 'ne'] as const) {
          const c = run(look, pose({ arms, seated: i % 3 === 0, dir: view === 'se' ? 'right' : 'up' }), view, i % 2);
          expect(c.under.flat()).not.toContain('#ff00ff');
          expect(c.over?.flat() ?? []).not.toContain('#ff00ff');
          expect(c.under.flat().filter(Boolean).length).toBeGreaterThan(150);
        }
    }
  }, LIBRARY_SWEEP_MS);
  it('names every layer a look can ask for', () => {
    for (let i = 0; i < 400; i++) {
      const look = lookFor(`n-${i}`, i % 2 ? { kind: 'lead' } : { kind: 'hire', type: ['Explore', 'Plan', 'code-reviewer'][i % 3]!, team: '#5ea8f0' });
      for (const view of ['se', 'ne'] as const) {
        expect(hasProd(PERSON_NAMING.outfit(look.outfit, view)), PERSON_NAMING.outfit(look.outfit, view)).toBe(true);
        if (look.hair !== 'bald') expect(hasProd(PERSON_NAMING.hair(look.hair, view)), PERSON_NAMING.hair(look.hair, view)).toBe(true);
        for (const e of look.extras) {
          const n = PERSON_NAMING.extra(e, view);
          if (n) expect(hasProd(n), n).toBe(true);
        }
        for (const anim of ANIM_IDS) expect(hasProd(PERSON_NAMING.skirt('stand', look.build, anim, view)!), anim).toBe(true);
      }
    }
  }, LIBRARY_SWEEP_MS);
  it('recolours the body per look: skin, top, and long sleeves in the top colour', () => {
    const look: Look = { ...lookFor('x'), outfit: 'shirt', top: ['#123456', '#0f0f0f'], skin: ['#aa0000', '#550000'], key: 'recolour-shirt' };
    expect(count(run(look).under, '#123456')).toBeGreaterThan(12);
    expect(count(run(look).under, '#aa0000')).toBeGreaterThan(20);
    expect(recolorsFor(look).body.Y).toBe('#123456');
    expect(recolorsFor({ ...look, outfit: 'tee', key: 'recolour-tee' }).body.Y).toBe('#aa0000');
  });
  it('dresses the boss in the blazer colour with a mustard tie, standing and seated', () => {
    expect(count(run(BOSS_LOOK).under, BOSS_LOOK.outer[0])).toBeGreaterThan(12);
    expect(count(run(BOSS_LOOK).under, '#f0b43c')).toBeGreaterThan(0);
    expect(count(run(BOSS_LOOK, pose({ seated: true })).under, '#f0b43c')).toBeGreaterThan(0);
  });
  it('draws the lanyard strap in the team strap colour', () => {
    const lead = { ...lookFor('lead', { kind: 'lead' }), outfit: 'tee' as const, key: 'lead-tee' };
    expect(count(run(lead).under, lead.strap)).toBeGreaterThan(3);
  });
  it('draws skirts standing and seated', () => {
    const skirt: Look = { ...lookFor('sk'), outfit: 'skirt', bottom: ['#00ff00', '#008800'], key: 'prod-skirt' };
    expect(count(run(skirt).under, '#00ff00')).toBeGreaterThan(10);
    expect(count(run(skirt, pose({ seated: true })).under, '#00ff00')).toBeGreaterThan(10);
  });
  it('moves head layers with the breathing frame', () => {
    const look: Look = { ...lookFor('b'), hair: 'short' };
    expect(run(look, pose(), 'se', 1).head[1] - run(look, pose(), 'se', 0).head[1]).toBe(1);
  });
  it('puts head accessories over the face (cap) and the rest under it', () => {
    const look: Look = { ...lookFor('c'), extras: ['cap', 'glasses'] };
    expect(run(look).over).not.toBeNull();
    expect(run({ ...look, extras: ['glasses'], key: 'no-cap' }).over).toBeNull();
  });
  it('raises a real hand above the head when the person needs you', () => {
    const look: Look = lookFor('r');
    expect(topRow(run(look, pose({ arms: 'raise' })).under)).toBeLessThan(topRow(run(look).under));
  });
  it('has anchors for every registered body', () => {
    const bodies = [...SPRITES.keys()].filter((n) => /^person-(slim|average|broad)-.+-(se|ne)$/.test(n));
    expect(bodies.length).toBe(ANIM_IDS.length * 6);
    for (const n of bodies) expect(hasArtAnchors(n), n).toBe(true);
  });
});

describe('chibi faces', () => {
  it('worried shows the sweat drop, frustrated the anger mark, both outside the face', () => {
    expect(face3q('worried', false).marks.length).toBeGreaterThan(0);
    expect(face3q('frustrated', false).marks.length).toBeGreaterThan(0);
    expect(face3q('neutral', false).marks).toEqual([]);
  });
  it('has 2x3 eyes with a glint that blink to one row, and leaves closed eyes alone', () => {
    const eyes = (f: ReturnType<typeof face3q>): number => f.features.filter(([x, y, k]) => [8, 9, 12, 13].includes(x) && y >= 8 && y <= 10 && (k === 'O' || k === 'W')).length;
    expect(eyes(face3q('neutral', false))).toBe(12);
    expect(eyes(face3q('neutral', true))).toBe(4);
    expect(face3q('happy', true)).toEqual(face3q('happy', false));
  });
  it('blushes on every calm face', () => {
    const blush = (f: ReturnType<typeof face3q>): boolean => f.features.some(([, , k]) => k === 'u');
    for (const f of ['neutral', 'focused', 'thinking', 'happy', 'talking', 'tired', 'yawn', 'asleep'] as const) expect(blush(face3q(f, false)), f).toBe(true);
    for (const f of ['worried', 'frustrated'] as const) expect(blush(face3q(f, false)), f).toBe(false);
  });
  it('talks with two mouth frames on calm faces, never over worry', () => {
    expect(face3q('neutral', false, true, 0)).not.toEqual(face3q('neutral', false, true, 1));
    expect(face3q('worried', false, true, 1)).toEqual(face3q('worried', false));
  });
  it('keeps features inside the 18x18 head crop', () => {
    for (const f of ['neutral', 'focused', 'happy', 'frustrated', 'surprised', 'tired', 'thinking', 'yawn', 'worried', 'asleep', 'talking'] as const)
      for (const [x, y] of [...face3q(f, false).features, ...face3q(f, false).marks]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(18);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(18);
      }
  });
});
