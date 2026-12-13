import { describe, expect, it } from 'vitest';
import { FLOORS, GRID, noWaiting, SLOTS } from '../src/core/building';
import { podDoor } from '../src/core/pieces';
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

function watch(o: OfficeSim, toMs: number): { stacked: string[]; onFurniture: string[]; inTheWay: string[] } {
  const stacked: string[] = [];
  const onFurniture: string[] = [];
  const inTheWay: string[] = [];
  const idleAt = new Map<string, number>();
  // A squeeze past someone in a narrow aisle overlaps for a step; standing on someone lasts longer.
  let lasting = new Map<string, number>();
  o.run(0, toMs, (now) => {
    const pairs = clashes(standers(o.chars.values(), now), 0.5);
    lasting = new Map(pairs.map((p) => [p.split(' @')[0]!, (lasting.get(p.split(' @')[0]!) ?? 0) + 1]));
    stacked.push(...pairs.filter((p) => lasting.get(p.split(' @')[0]!)! >= LASTING_TICKS).map((c) => `${now}: ${c}`));
    for (const c of o.chars.values()) {
      const t = c.currentTile();
      if (!c.isHidden(now) && c.arrived() && GRID.blocked(t.x, t.y)) onFurniture.push(`${now}: ${c.sid} on ${t.x},${t.y}`);
      const waiting = !c.isHidden(now) && c.arrived() && noWaiting(t.x, t.y);
      idleAt.set(c.sid, waiting ? (idleAt.get(c.sid) ?? 0) + 1 : 0);
      if (idleAt.get(c.sid) === LASTING_TICKS) inTheWay.push(`${now}: ${c.sid} waits on ${t.x},${t.y}`);
    }
  });
  return { stacked, onFurniture, inTheWay };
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
    expect(r.inTheWay.slice(0, 5)).toEqual([]);
  });

  it('spreads helpers who all go to browse at once over the kiosks and the shelf, not a crowd at the kiosks', () => {
    const o = officeSim();
    o.lead('lead0', 0);
    for (let i = 0; i < 8; i++) o.hire(`hire${i}`, 'lead0', 0);
    o.run(0, 12_000);
    for (const sid of o.chars.keys()) if (sid.startsWith('hire')) tool(sid, 'web', 12_000, 'docs', 20_000).forEach((ev) => o.push(sid, ev, 12_000));
    const kiosks = FLOORS[0]!.furniture.filter((f) => f.kind === 'kiosk');
    let most = 0;
    o.run(12_000, 30_000, (now) => {
      const round = [...o.chars.values()].filter((c) => {
        const t = c.currentTile();
        return !c.isHidden(now) && kiosks.some((k) => Math.abs(t.x - k.rect.x) <= 2 && Math.abs(t.y - k.rect.y) <= 2);
      });
      if (now > 22_000) most = Math.max(most, round.length);
    });
    expect(most).toBeLessThanOrEqual((SLOTS.kiosk?.length ?? 0) + 1);
  });

  it('keeps the tiles round the lobby kiosks and the pod door clear for walking', () => {
    // Read from the shipped plan, so the rule follows the kiosks and the pod wherever the layout puts them.
    const plan = FLOORS[0]!;
    const kiosks = plan.furniture.filter((f) => f.kind === 'kiosk');
    expect(kiosks.length).toBeGreaterThan(0);
    const users = new Set(Object.values(SLOTS).flat().map((s) => `${s.x},${s.y}`));
    for (const k of kiosks) {
      const { x, y, w } = k.rect;
      const beside = [[x - 1, y], [x + w, y]].filter(([tx, ty]) => !users.has(`${tx},${ty}`) && !GRID.blocked(tx!, ty!));
      for (const [tx, ty] of beside) expect(noWaiting(tx!, ty!), `${tx},${ty} beside the kiosk`).toBe(true);
    }
    for (const u of users) {
      const [ux, uy] = u.split(',').map(Number);
      if (kiosks.some((k) => Math.abs(k.rect.x - ux!) + Math.abs(k.rect.y - uy!) === 1)) expect(noWaiting(ux!, uy!), `kiosk user spot ${u}`).toBe(false);
    }
    for (const pod of plan.furniture.filter((f) => f.kind === 'pod')) {
      const door = podDoor(pod.rect);
      expect(noWaiting(door.x, door.y), 'pod door').toBe(true);
    }
  });
});
