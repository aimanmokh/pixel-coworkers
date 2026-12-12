import { describe, expect, it } from 'vitest';
import { GRID } from '../src/core/building';
import type { ToolKind } from '../src/core/types';
import { clashes, officeSim, standers, tool, type OfficeSim } from './helpers/office-sim';

/**
 * Crowds in the office (docs/STANDARD.md, "bodies are believable"): however many people come in
 * at once and wherever their work sends them, nobody stands on anybody else and nobody stands on
 * furniture.
 */

/** About a third of a second. */
const LASTING_TICKS = 10;
const KINDS: readonly ToolKind[] = ['read', 'edit', 'bash', 'web', 'browser', 'mcp', 'plan', 'design', 'skill'];

function busyDay(o: OfficeSim, leads: number, hires: number): void {
  for (let i = 0; i < leads; i++) o.lead(`lead${i}`, 0);
  for (let i = 0; i < hires; i++) o.hire(`hire${i}`, `lead${i % leads}`, 0);
  for (const sid of o.chars.keys()) {
    for (let k = 0; k < 12; k++) {
      const at = 2000 + k * 3500 + (sid.length * 137) % 900;
      tool(sid, KINDS[(k + sid.charCodeAt(sid.length - 1)) % KINDS.length]!, at, 'npm test', 1500).forEach((ev) => o.push(sid, ev, at));
    }
  }
}

function watch(o: OfficeSim, toMs: number): { stacked: string[]; onFurniture: string[] } {
  const stacked: string[] = [];
  const onFurniture: string[] = [];
  // A squeeze past someone in a narrow aisle overlaps for a step; standing on someone lasts longer.
  let lasting = new Map<string, number>();
  o.run(0, toMs, (now) => {
    const pairs = clashes(standers(o.chars.values(), now), 0.5);
    lasting = new Map(pairs.map((p) => [p.split(' @')[0]!, (lasting.get(p.split(' @')[0]!) ?? 0) + 1]));
    stacked.push(...pairs.filter((p) => lasting.get(p.split(' @')[0]!)! >= LASTING_TICKS).map((c) => `${now}: ${c}`));
    for (const c of o.chars.values()) {
      const t = c.currentTile();
      if (!c.isHidden(now) && c.arrived() && GRID.blocked(t.x, t.y)) onFurniture.push(`${now}: ${c.sid} on ${t.x},${t.y}`);
    }
  });
  return { stacked, onFurniture };
}

describe('office occupancy', () => {
  it('never stacks people who arrive together at the front door', () => {
    const o = officeSim();
    for (let i = 0; i < 4; i++) o.lead(`lead${i}`, 0);
    for (let i = 0; i < 6; i++) o.hire(`hire${i}`, 'lead0', 0);
    const r = watch(o, 20_000);
    expect(r.stacked.slice(0, 5)).toEqual([]);
  });

  it('keeps a busy office one person to a tile, off the furniture', () => {
    const o = officeSim();
    busyDay(o, 5, 10);
    const r = watch(o, 50_000);
    expect(r.stacked.slice(0, 5)).toEqual([]);
    expect(r.onFurniture.slice(0, 5)).toEqual([]);
  });
});
