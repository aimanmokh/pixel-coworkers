import { describe, expect, it } from 'vitest';
import { deskSpot, stackFrame } from '../src/web/eng-room';

describe('desk clutter', () => {
  it('keeps the front desks\' clutter exactly where it always sat', () => {
    expect(deskSpot(false, 'monitor2')).toEqual([34, 5]);
    expect(deskSpot(false, 'mug')).toEqual([29, 9]);
    expect(deskSpot(false, 'papers')).toEqual([21, 5]);
    expect(deskSpot(false, 'notes')).toEqual([29, 3]);
  });

  it('puts a back-row desk\'s clutter at its ends, clear of the monitors in the middle', () => {
    for (const spot of ['succulent', 'mug', 'papers', 'notes', 'stack', 'folder'] as const) {
      const [dx] = deskSpot(true, spot);
      const x = dx / 16;
      expect(x < 0.8 || x > 2.0, spot).toBe(true);
    }
  });

  it('stacks printouts higher as the context window fills, with a red tab when nearly full', () => {
    expect([undefined, 0.3, 0.55, 0.7, 0.8, 0.95].map(stackFrame)).toEqual([null, null, 0, 1, 2, 3]);
  });
});
