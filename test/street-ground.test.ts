import { describe, expect, it } from 'vitest';
import { SPRITES } from '../src/web/sprites/index';

describe('summer pavements (round 2: a snow-like white speckle)', () => {
  it('carry no lone near-white glint pixels on the pavement slabs', () => {
    for (const name of ['iso-sidewalk', 'iso-kerb', 'iso-kerb-far']) {
      for (const frame of SPRITES.get(name)!.frames) {
        for (const row of frame) expect(row, name).not.toMatch(/[hi]g[hi]/);
      }
    }
  });
});

describe('edging where paving meets the lawn (FRONT-03)', () => {
  it('finds the lawn edges of the apron, the forecourt and the shelter pad', async () => {
    const { lawnEdges, BUILDING, SHELTER_PAD, PAVEMENT, FORECOURT } = await import('../src/web/street-layout');
    // The apron's left side, beside the tall left wall.
    expect(lawnEdges(BUILDING.x0 - 1, BUILDING.y0 + 5)).toEqual(['-x']);
    // The forecourt's left corner, on the pavement's back edge: lawn on its left only.
    expect(lawnEdges(FORECOURT.from, PAVEMENT.from - 1)).toEqual(['-x']);
    // The pad's ends.
    expect(lawnEdges(SHELTER_PAD.from, PAVEMENT.from - 1)).toEqual(['-x']);
    expect(lawnEdges(SHELTER_PAD.to - 1, PAVEMENT.from - 1)).toEqual(['+x']);
    expect(lawnEdges(SHELTER_PAD.from + 1, PAVEMENT.from - 2)).toEqual(['-y']);
    // Lawn and the middle of the forecourt have none.
    expect(lawnEdges(BUILDING.x0 - 5, BUILDING.y0 + 5)).toEqual([]);
    expect(lawnEdges(BUILDING.x0 + 4, BUILDING.y1 + 2)).toEqual([]);
  });
});
