import { describe, expect, it } from 'vitest';
import { checkDoc, defaultDoc, docIssues, DOC_LIMITS, parseDoc, type LayoutDoc } from '../src/core/layout-doc';

const doc = defaultDoc();
const codes = (d: LayoutDoc): string[] => docIssues(d).map((i) => i.code);

describe('the version 3 document shape', () => {
  it('refuses unknown keys, kinds, sizes, turns, finishes and bad numbers', () => {
    const bad: unknown[] = [
      null, [], 'x', { ...doc, version: 2 }, { ...doc, extra: 1 }, { ...doc, name: '' }, { ...doc, name: '<b>hi</b>' },
      { ...doc, orientation: 45 }, { ...doc, footprint: [] }, { ...doc, footprint: [{ x: 1, y: 2, w: 0, h: 3 }] },
      { ...doc, footprint: [{ x: -1, y: 2, w: 3, h: 3 }] }, { ...doc, entrance: { x: 1.5, y: 2 } },
      { ...doc, furniture: [{ ...doc.furniture[0]!, kind: 'bossChair' }] },
      { ...doc, furniture: [{ ...doc.furniture[0]!, rot: 45 }] },
      { ...doc, furniture: [{ ...doc.furniture[0]!, w: 7, h: 7 }] },
      { ...doc, furniture: [{ ...doc.furniture[0]!, id: 'Has Spaces' }] },
      { ...doc, furniture: [{ ...doc.furniture[0]!, onclick: 'x' }] },
      { ...doc, rooms: [{ ...doc.rooms[0]!, floor: 'iso-floor-lava' }] },
      { ...doc, rooms: [{ ...doc.rooms[0]!, type: 'dungeon' }] },
      { ...doc, rooms: [{ ...doc.rooms[0]!, colour: 'red' }] },
      { ...doc, windows: [{ x: 1, y: 2, len: 2, side: 'up' }] },
      { ...doc, walls: [{ x: 1, y: 2, len: 2, axis: 'z', kind: 'wall' }] },
      { ...doc, furniture: Array.from({ length: DOC_LIMITS.furniture + 1 }, (_, i) => ({ id: `p${i}`, kind: 'plant', x: 1, y: 2 })) },
    ];
    for (const b of bad) expect(parseDoc(b)).toBeNull();
  });

  it('returns only the known keys and keeps turned pieces', () => {
    const withTurn = { ...doc, furniture: [...doc.furniture, { id: 'turned', kind: 'sofa', x: 5, y: 40, rot: 90 }] };
    expect(parseDoc(withTurn)?.furniture.at(-1)).toEqual({ id: 'turned', kind: 'sofa', x: 5, y: 40, rot: 90 });
    expect(parseDoc({ ...doc, furniture: [{ id: 'a', kind: 'plant', x: 3, y: 3, rot: 0 }] })?.furniture[0]).toEqual({ id: 'a', kind: 'plant', x: 3, y: 3 });
  });

  it('refuses a document over the size cap before parsing it', () => {
    expect(checkDoc({ ...doc, name: 'x', pad: 'y'.repeat(DOC_LIMITS.chars) }).doc).toBeNull();
  });
});

describe('structural validation', () => {
  it('wants one connected footprint without holes, within the span', () => {
    expect(codes({ ...doc, footprint: [...doc.footprint, { x: 40, y: 2, w: 2, h: 2 }] })).toEqual(['footprint-split']);
    const ring = [{ x: 1, y: 2, w: 9, h: 2 }, { x: 1, y: 7, w: 9, h: 2 }, { x: 1, y: 4, w: 2, h: 3 }, { x: 8, y: 4, w: 2, h: 3 }];
    expect(codes({ ...doc, footprint: ring })).toEqual(['footprint-hole']);
    expect(codes({ ...doc, footprint: [{ x: 1, y: 2, w: 64, h: 3 }, { x: 1, y: 5, w: 1, h: 2 }] })).not.toContain('footprint-span');
    expect(codes({ ...doc, footprint: [{ x: 1, y: 2, w: 64, h: 3 }, { x: 65, y: 2, w: 1, h: 1 }] })).toEqual(['footprint-span']);
  });

  it('wants rooms and walls inside, doorways in walls, unique names and ids', () => {
    const shrunk = { ...doc, footprint: [{ x: 1, y: 2, w: 28, h: 30 }], entrance: { x: 14, y: 31 } };
    expect(codes(shrunk)).toEqual(expect.arrayContaining(['room-outside', 'wall-outside']));
    expect(codes({ ...doc, doorways: [...doc.doorways, { x: 20, y: 20 }] })).toContain('doorway-off-wall');
    expect(codes({ ...doc, rooms: [...doc.rooms, { ...doc.rooms[1]!, id: 'copy' }] })).toContain('room-duplicate');
    expect(codes({ ...doc, furniture: [...doc.furniture, { ...doc.furniture[0]! }] })).toContain('id-duplicate');
  });

  it('wants windows on outside walls and warns when one faces the camera', () => {
    expect(codes({ ...doc, windows: [{ x: 10, y: 10, len: 2, side: 'north' }] })).toContain('window-not-outer');
    const front = docIssues({ ...doc, windows: [{ x: 3, y: 43, len: 2, side: 'south' }] });
    expect(front).toEqual([expect.objectContaining({ code: 'window-hidden', severity: 'warning' })]);
    expect(checkDoc({ ...doc, windows: [{ x: 3, y: 43, len: 2, side: 'south' }] }).ok).toBe(true);
  });

  it('reports office problems with the piece id and plan-frame tiles', () => {
    const desks = new Set(['desk', 'deskBack']);
    const issues = docIssues({ ...doc, furniture: doc.furniture.filter((p) => !desks.has(p.kind)) });
    expect(issues.some((i) => i.code === 'office' && /at least 4 desks/.test(i.message))).toBe(true);
    const blocked = docIssues({ ...doc, furniture: [...doc.furniture, { id: 'in-door', kind: 'plant', x: 13, y: 5 }] });
    expect(blocked).toContainEqual(expect.objectContaining({ code: 'office', piece: 'in-door', tiles: [{ x: 13, y: 5 }] }));
  });
});
