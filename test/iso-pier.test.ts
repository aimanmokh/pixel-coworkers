import { describe, expect, it } from 'vitest';
import { cornerPiers, junctionPier, trimToPiers } from '../src/web/iso-pier';
import type { Run } from '../src/web/iso-walls';

/** The main floor's footprint: x 1..28, y 2..43, the terrace open to the sky at x 23..28, y 2..7. */
const inside = (x: number, y: number): boolean => x >= 1 && x <= 28 && y >= 2 && y <= 43;
const outdoor = (x: number, y: number): boolean => x >= 23 && x <= 28 && y >= 2 && y <= 7;

describe('corner piers where a tall wall meets the low sill (FRONT-02)', () => {
  const piers = cornerPiers({ inside, outdoor, backRow: 2, cols: 30, rows: 48 });

  it('stands a pier at the front-left corner, where the tall left wall meets the front sill', () => {
    const p = piers.find((q) => q.side === 'left');
    expect(p).toBeDefined();
    const [x0, y0, x1, y1] = p!.box;
    // From the back of the tall wall out along the sill, and from inside the corner to the sill's face.
    expect(x0).toBeLessThan(1);
    expect(x1).toBeGreaterThan(1.3);
    expect(y0).toBeLessThan(44);
    expect(y1).toBeGreaterThan(44);
  });

  it('stands one where the tall back wall stops at the terrace railing', () => {
    const p = piers.find((q) => q.side === 'back');
    expect(p).toBeDefined();
    const [x0, , x1] = p!.box;
    expect(x0).toBeLessThan(23);
    expect(x1).toBeLessThanOrEqual(23);
  });

  it('puts none where two tall walls meet or two low ones do', () => {
    expect(piers).toHaveLength(2);
  });

  it('starts the sill at the pier, with no outlined end inside it', () => {
    const run: Run = { axis: 'x', kind: 'wall', box: [0.9, 44, 29.18, 44.18], paints: Array(28).fill('#efe6d6'), from: 1, open: [true, true], jamb: [false, false] };
    const left = piers.find((q) => q.side === 'left')!;
    const trimmed = trimToPiers(run, piers);
    expect(trimmed.box[0]).toBeCloseTo(left.box[2]);
    expect(trimmed.open[0]).toBe(false);
    expect(trimmed.box[2]).toBe(29.18);
    expect(trimmed.open[1]).toBe(true);
  });
  it('gives the mail|lobby wall a solid pier at the front, with the sill and the shop glass stopping at it (FRONT-09)', () => {
    const pier = junctionPier(7.5, 43);
    const mail: Run = { axis: 'x', kind: 'wall', box: [1.4, 44, 8.59, 44.18], paints: Array(7).fill('#efe6d6'), from: 1, open: [false, false], jamb: [false, false] };
    const glass: Run = { axis: 'x', kind: 'glass', box: [7.41, 44, 14, 44.18], paints: Array(6).fill('#efe6d6'), from: 8, open: [false, true], jamb: [false, true] };
    expect(trimToPiers(mail, [pier]).box[2]).toBeCloseTo(pier.box[0]);
    expect(trimToPiers(glass, [pier]).box[0]).toBeCloseTo(pier.box[2]);
    expect(pier.box[3]).toBeGreaterThan(44);
  });
});
