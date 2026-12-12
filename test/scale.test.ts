import { describe, expect, it } from 'vitest';
import { PIECE_KINDS, PIECES } from '../src/core/pieces';
import { measureSprite } from '../src/web/scale-measure';
import { PERSON_PX, SCALE_SPEC, STREET_SIZE, TILE_EDGE_PX } from '../src/web/scale-spec';
import { SPRITES } from '../src/web/sprites/index';

/** Kinds whose palette sprite is not one picture of the whole default footprint. */
const SEGMENTED = new Set(['cabinet', 'whiteboard', 'pod']);

const spec = (name: string) => SCALE_SPEC.find((s) => s.sprite === name)!;
/** Measured height of a spec'd sprite in person heights. */
const persons = (name: string): number => {
  const s = spec(name);
  return measureSprite(s.sprite, s.w, s.h, s.shape)!.height / PERSON_PX;
};

describe('scale (docs/POLISH.md, "Scale": 1 tile = 1 m across; 20 px per metre indoors, 16 on the street; a person 28 px)', () => {
  it.each(SCALE_SPEC.map((s) => [s.sprite, s] as const))('%s stands at its real height', (_name, spec) => {
    const m = measureSprite(spec.sprite, spec.w, spec.h, spec.shape);
    expect(m, `${spec.sprite} is missing`).not.toBeNull();
    expect(Math.abs(m!.height - spec.px), `${spec.what}: ${m!.height} px, spec ${spec.px}`).toBeLessThanOrEqual(spec.tolerance);
  });

  it.each(SCALE_SPEC.filter((s) => s.h > 0).map((s) => [s.sprite, s] as const))('%s sits on its footprint', (_name, spec) => {
    const m = measureSprite(spec.sprite, spec.w, spec.h, spec.shape)!;
    const pad = spec.pad ?? 0;
    expect(SPRITES.get(spec.sprite)!.anchor[0], 'anchor x = h * 16 + pad, on the north corner').toBe(Math.round(spec.h * 16) + pad);
    expect(m.overhang, 'no pixel outside the footprint columns (plus its pad)').toBeLessThanOrEqual(pad + 2);
  });

  it.each(PIECE_KINDS.filter((k) => !SEGMENTED.has(k)).map((k) => [k] as const))('the %s sprite matches its PIECES footprint', (kind) => {
    const spec = PIECES[kind];
    const [w, h] = spec.sizes[0]!;
    const m = measureSprite(spec.sprite, w, h, 'box');
    expect(m, `${spec.sprite} is missing`).not.toBeNull();
    expect(m!.anchorOk).toBe(true);
    expect(m!.overhang).toBeLessThanOrEqual(2);
  });
});

describe('street scale sheet, in person units (judge item A4)', () => {
  it('vehicle footprints follow STREET_SIZE at 1 m per tile', () => {
    for (const [kind, [w, h]] of Object.entries(STREET_SIZE)) {
      const s = spec(`iso-${kind}`);
      expect([s.w, s.h], kind).toEqual([w, h]);
      const sprite = SPRITES.get(s.sprite)!;
      expect(sprite.frames[0]![0]!.length, `${kind} sprite width`).toBe(Math.ceil((w + h) * 16) + 1);
    }
  });

  it('a bus is 6.5 to 8 people long on screen', () => {
    const length = (STREET_SIZE.bus[0] * TILE_EDGE_PX) / PERSON_PX;
    expect(length).toBeGreaterThanOrEqual(6.5);
    expect(length).toBeLessThanOrEqual(8);
  });

  it('vehicle bodies are not flat: height at least the on-screen body width', () => {
    expect(persons('iso-bus')).toBeGreaterThanOrEqual(1.7);
    expect(persons('iso-van')).toBeGreaterThanOrEqual(1.25);
    expect(persons('iso-van')).toBeLessThanOrEqual(1.5);
  });

  it('the shelter is 1.35 people tall', () => {
    expect(Math.abs(persons('iso-bus-stop') - 1.35)).toBeLessThanOrEqual(0.15);
  });

  it('a street lamp is a 5 m pedestrian column, about 2.9 people tall', () => {
    expect(persons('iso-streetlamp')).toBeGreaterThanOrEqual(2.6);
    expect(persons('iso-streetlamp')).toBeLessThanOrEqual(3.1);
  });

  it('vehicles stand at their real heights against a 1.75 m person: van 1.4, bus 1.8; the shelter 1.4 (the car is checked by its spec, at its set-back cabin)', () => {
    expect(Math.abs(persons('iso-van') - 1.4)).toBeLessThanOrEqual(0.12);
    expect(Math.abs(persons('iso-bus') - 1.8)).toBeLessThanOrEqual(0.12);
    expect(Math.abs(measureSprite('iso-bus-stop-roof', 3, 1.5, 'box')!.height / PERSON_PX - 1.4)).toBeLessThanOrEqual(0.12);
  });

  it('a litter bin is half a person', () => {
    expect(persons('iso-bin-street')).toBeGreaterThanOrEqual(0.45);
    expect(persons('iso-bin-street')).toBeLessThanOrEqual(0.6);
  });

  it('street trees are 3.5 to 4 people tall', () => {
    for (const name of ['iso-tree', 'iso-tree-b', 'iso-tree-blossom', 'iso-tree-bare']) {
      expect(persons(name), name).toBeGreaterThanOrEqual(3.5);
      expect(persons(name), name).toBeLessThanOrEqual(4);
    }
  });

  it('the lamp has the same geometry day and night', () => {
    const [day, night] = SPRITES.get('iso-streetlamp')!.frames;
    const shape = (f: readonly string[]) => f.map((r) => r.replace(/[^.]/g, '#')).join('\n');
    expect(night, 'a night frame').toBeDefined();
    expect(shape(night!)).toBe(shape(day!));
  });
});
