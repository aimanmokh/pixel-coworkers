import { describe, expect, it } from 'vitest';
import { EngWorld, type EngPerson } from '../src/web/eng-world';

const person = (sid: string, desk: number | null, parent: string | null = null, act: string | null = null, arrived = false): EngPerson => ({
  sid,
  desk,
  parent,
  arrived,
  act: () => act,
  isSubagent: () => parent !== null,
});

describe("Engineering's view of the office", () => {
  it("counts each lead's subagents on the lead's desk", () => {
    const w = new EngWorld();
    const v = w.view([person('lead', 3), person('a', 7, 'lead'), person('b', null, 'lead'), person('other', 5)], 0, false, null, () => null);
    expect(v.deskSubagents.get(3)).toBe(2);
    expect(v.deskSubagents.has(5)).toBe(false);
  });

  it('gives each desk its owner\'s context share', () => {
    const v = new EngWorld().view([person('lead', 3)], 0, false, null, (sid) => (sid === 'lead' ? 0.8 : null));
    expect(v.deskContext.get(3)).toBe(0.8);
  });

  it('remembers who fetched a folder from the cabinet', () => {
    const w = new EngWorld();
    w.view([person('lead', 3, null, 'read', true)], 100, false, null, () => null);
    expect(w.view([person('lead', 3)], 5000, false, null, () => null).deskFolderAt.get(3)).toBe(100);
  });

  it('empties the paper bin when night falls', () => {
    const w = new EngWorld();
    w.apply({ sid: 's', ts: 0, t: 'tool_end', id: 'x', ok: false, output: [] }, 1);
    expect(w.view([], 2, false, null, () => null).binPapers).toBe(1);
    expect(w.view([], 3, true, null, () => null).binPapers).toBe(0);
  });
});

describe('the water cooler', () => {
  it('glugs only while someone stands at it', () => {
    const at = (x: number, y: number): EngPerson => ({ ...person('p', null), tile: [x, y] });
    const w = new EngWorld();
    const cooler = { x: 2, y: 2 };
    expect(w.view([at(8, 8)], 0, false, null, () => null).inUse(cooler)).toBe(false);
    expect(w.view([at(2.5, 3.4)], 0, false, null, () => null).inUse(cooler)).toBe(true);
  });
});
