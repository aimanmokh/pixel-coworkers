import { describe, expect, it } from 'vitest';
import { hasArtAnchors } from '../src/web/people/anchors';
import { compose, recolorsFor, type Grid, type SpriteLookup } from '../src/web/people/compose';
import { face3q } from '../src/web/people/faces3q';
import { BOSS_LOOK, lookFor, TEAM_HUES, type Look } from '../src/web/people/look';
import { activeNaming, PERSON_NAMING, PROTO_NAMING } from '../src/web/people/names';
import { resolveBody } from '../src/web/people/poses';
import type { Pose } from '../src/web/person';
import { CHAR_PROTO } from '../src/web/sprites/char-proto';
import type { Sprite } from '../src/web/sprites/format';
import { SPRITES } from '../src/web/sprites/index';

const PROTO = new Map(CHAR_PROTO.sprites.map((s) => [s.name, { ...s, palette: CHAR_PROTO.palette }]));
const lookup: SpriteLookup = (n) => PROTO.get(n);
const has = (n: string): boolean => PROTO.has(n);
const pose = (p: Partial<Pose> = {}): Pose => ({ dir: 'right', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, ...p });

function draw(look: Look, p: Pose = pose(), frame = 0, raiseHand = false): ReturnType<typeof compose> {
  const body = resolveBody(p, p.dir === 'up' ? 'ne' : 'se', look.build, PROTO_NAMING, has)!;
  return compose({ look, body, frame, naming: PROTO_NAMING, sprites: lookup, raiseHand });
}
const topRow = (g: Grid): number => g.findIndex((row) => row.some(Boolean));
const count = (g: Grid, colour: string): number => g.flat().filter((c) => c === colour).length;

describe('composer against the prototype layers', () => {
  it('composes every look without unknown colours, in both views', () => {
    for (let i = 0; i < 300; i++) {
      const look = lookFor(`s-${i}`, i % 3 ? { kind: 'lead' } : { kind: 'hire', type: ['Explore', 'Plan', 'code-reviewer'][i % 3]!, team: TEAM_HUES.teal.top[0] });
      for (const dir of ['right', 'up'] as const) {
        const c = draw(look, pose({ dir }));
        expect(c.under.flat()).not.toContain('#ff00ff');
        expect(c.over?.flat() ?? []).not.toContain('#ff00ff');
      }
    }
  });
  it('recolours the body per look: skin, top, and long sleeves in the top colour', () => {
    const look: Look = { ...lookFor('x'), outfit: 'shirt', top: ['#123456', '#0f0f0f'], skin: ['#aa0000', '#550000'], key: 'recolour-shirt' };
    const g = draw(look).under;
    expect(count(g, '#123456')).toBeGreaterThan(20);
    expect(count(g, '#aa0000')).toBeGreaterThan(20);
    expect(recolorsFor(look).body.Y).toBe('#123456');
    expect(recolorsFor({ ...look, outfit: 'tee', key: 'recolour-tee' }).body.Y).toBe('#aa0000');
  });
  it('dresses the boss in the blazer colour with a mustard tie', () => {
    const g = draw(BOSS_LOOK).under;
    expect(count(g, BOSS_LOOK.outer[0])).toBeGreaterThan(20);
    expect(count(g, '#f0b43c')).toBeGreaterThan(0);
  });
  it('draws the lanyard strap in the team strap colour', () => {
    const lead = { ...lookFor('lead', { kind: 'lead' }), outfit: 'tee' as const, key: 'lead-tee' };
    expect(count(draw(lead).under, lead.strap)).toBeGreaterThan(3);
  });
  it('makes tall people 2 px taller, head and face included', () => {
    const base: Look = { ...lookFor('t'), tall: false };
    const short = draw(base);
    const tall = draw({ ...base, tall: true, key: `${base.key}-tall` });
    expect(topRow(short.under) - topRow(tall.under)).toBe(2);
    expect(short.head[1] - tall.head[1]).toBe(2);
    expect(tall.under[39]!.some(Boolean)).toBe(true);
  });
  it('moves head layers with the breathing frame', () => {
    const look: Look = { ...lookFor('b'), tall: false, hair: 'short' };
    expect(draw(look, pose(), 1).head[1] - draw(look, pose(), 0).head[1]).toBe(1);
  });
  it('puts head accessories over the face (cap) and the rest under it', () => {
    const look: Look = { ...lookFor('c'), extras: ['cap', 'glasses'] };
    const c = draw(look);
    expect(c.over).not.toBeNull();
    expect(draw({ ...look, extras: ['glasses'], key: 'no-cap' }).over).toBeNull();
  });
  it('adds a code raised hand above the head when the body has no raise-hand art', () => {
    const look: Look = { ...lookFor('r'), tall: false };
    const plain = draw(look, pose({ arms: 'raise' }));
    const raised = draw(look, pose({ arms: 'raise' }), 0, true);
    expect(topRow(raised.under)).toBeLessThan(topRow(plain.under));
  });
});

describe('composer against production-shaped layers', () => {
  const rows = (fill: (x: number, y: number) => string, w = 24, h = 40): string[] =>
    Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fill(x, y)).join(''));
  const sprite = (name: string, anchor: readonly [number, number], frames: string[][]): Sprite => ({ name, anchor, frames, palette: CHAR_PROTO.palette });
  const set = new Map<string, Sprite>([
    ['person-average-sit-type-se', sprite('person-average-sit-type-se', [12, 39], [rows((x, y) => (y > 10 && x > 4 && x < 20 ? 'T' : '.'))])],
    ['person-average-sit-type-se-front', sprite('f', [12, 39], [rows((x, y) => (y === 30 && x === 12 ? 'S' : '.'))])],
    ['person-outfit-tee-se', sprite('o', [12, 1], [rows((x, y) => (y === 2 && x === 12 ? 'O' : '.'), 24, 16)])],
    ['person-skirt-sit-se', sprite('k', [12, 19], [rows((x, y) => (y === 17 && x === 12 ? 'J' : '.'), 24, 20)])],
  ]);
  it('draws the front layer over the torso layers and the seated skirt at the hip', () => {
    const look: Look = { ...lookFor('p'), outfit: 'skirt', bottom: ['#00ff00', '#008800'], skin: ['#ff0000', '#880000'], extras: [], key: 'prod-skirt' };
    const body = resolveBody(pose({ seated: true, arms: 'type' }), 'se', 'average', PERSON_NAMING, (n) => set.has(n))!;
    expect(body.name).toBe('person-average-sit-type-se');
    const c = compose({ look, body, frame: 0, naming: PERSON_NAMING, sprites: (n) => set.get(n) });
    expect(c.under[30]![12]).toBe('#ff0000');
    expect(c.under[37]![12]).toBe('#00ff00');
    expect(c.head).toEqual([6, 13]);
  });
  it('switches naming to production once its core body is registered', () => {
    expect(activeNaming(() => false).id).toBe('proto');
    expect(activeNaming((n) => n === 'person-average-idle-se').id).toBe('proto');
    expect(activeNaming((n) => ['person-average-idle-se', 'person-hair-short-se', 'person-outfit-shirt-se'].includes(n)).id).toBe('person');
  });
  it('has anchors for every registered production body', () => {
    const bodies = [...SPRITES.keys()].filter((n) => /^person-(slim|average|broad)-.+-(se|ne)$/.test(n));
    for (const n of bodies) expect(hasArtAnchors(n), n).toBe(true);
  });
});

describe('3/4 faces', () => {
  it('worried shows the sweat drop, frustrated the anger mark, both outside the face', () => {
    expect(face3q('worried', false).marks.length).toBeGreaterThan(0);
    expect(face3q('frustrated', false).marks.length).toBeGreaterThan(0);
    expect(face3q('neutral', false).marks).toEqual([]);
  });
  it('blinks open eyes to one row, and leaves closed eyes alone', () => {
    const eyes = (f: ReturnType<typeof face3q>): number => f.features.filter(([x, y]) => (x === 8 || x === 11) && (y === 7 || y === 8)).length;
    expect(eyes(face3q('neutral', false))).toBe(4);
    expect(eyes(face3q('neutral', true))).toBe(2);
    expect(face3q('happy', true)).toEqual(face3q('happy', false));
  });
  it('talks with two mouth frames on calm faces, never over worry', () => {
    expect(face3q('neutral', false, true, 0)).not.toEqual(face3q('neutral', false, true, 1));
    expect(face3q('worried', false, true, 1)).toEqual(face3q('worried', false));
  });
  it('keeps features inside the head crop', () => {
    for (const f of ['neutral', 'focused', 'happy', 'frustrated', 'surprised', 'tired', 'thinking', 'yawn', 'worried', 'asleep', 'talking'] as const)
      for (const [x, y] of [...face3q(f, false).features, ...face3q(f, false).marks]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(16);
        expect(y).toBeLessThan(18);
      }
  });
});
