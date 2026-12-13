import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';

const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

describe('the way out to the garden (SITE-09)', () => {
  it('is a gate in the terrace rail on the building right edge, listed in the plan for the garden walk', () => {
    expect(MAIN.gates).toHaveLength(1);
    const gate = MAIN.gates![0]!;
    const terrace = MAIN.rooms.find((r) => r.name === 'Terrace')!;
    expect(inRect(gate.x, gate.y, terrace.rect)).toBe(true);
    expect(gate.face).toBe('right');
    expect(gate.x).toBe(Math.max(...MAIN.outline.map((o) => o.x + o.w - 1)));
  });

  it('opens onto clear deck, nothing standing in the gateway or the tile before it', () => {
    const gate = MAIN.gates![0]!;
    const blocked = MAIN.furniture.filter((f) => !['rug', 'pergola'].includes(f.kind)).some((f) => inRect(gate.x, gate.y, f.rect) || inRect(gate.x - 1, gate.y, f.rect));
    expect(blocked).toBe(false);
  });
});
