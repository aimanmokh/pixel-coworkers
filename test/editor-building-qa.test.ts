import { describe, expect, it } from 'vitest';
import { piecesUnderNewWalls } from '../src/core/editor/building-doors';
import { resizeSide, rotateBuilding, type OpResult } from '../src/core/editor/building-ops';
import { addRoom, paintArea } from '../src/core/editor/building-rooms';
import { addWall } from '../src/core/editor/building-walls';
import { tilesOf } from '../src/core/editor/polygon';
import { docIssues, docPlan, type LayoutDoc } from '../src/core/layout-doc';
import type { Rotation } from '../src/core/layout-doc/types';
import { pieceRect } from '../src/core/pieces';
import { rectTiles } from '../src/core/plan-derive';
import { firstRoomOfType, isFloorPatch } from '../src/core/room-types';
import { fromTemplate, TEMPLATES } from '../src/core/templates';
import { SelectTool } from '../src/web/editor/select-tool';
import { boxDoc, rect } from './helpers/building-docs';
import { fakeApi, ptr } from './helpers/fake-editor-api';

/** Regression tests for the editor QA pass, group D (building and room ops). */

function ok(r: OpResult): LayoutDoc {
  if (!r.ok) throw new Error(r.reason);
  return r.doc;
}

const errors = (doc: LayoutDoc): string[] => docIssues(doc).filter((i) => i.severity === 'error').map((i) => i.message);
const floorAt = (doc: LayoutDoc, x: number, y: number): string | undefined =>
  doc.rooms.find((r) => r.rects.some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h))?.floor;

describe('QA-10: a new walled room gets a doorway', () => {
  it('cuts a door into the new walls so the room can be walked into', () => {
    const doc = ok(addRoom(boxDoc(), rect(1, 2, 3, 2), { type: 'boss' }));
    const fresh = doc.doorways.filter((d) => !boxDoc().doorways.some((o) => o.x === d.x && o.y === d.y));
    expect(fresh.length).toBeGreaterThan(0);
    expect(docIssues(doc).map((i) => i.code)).not.toContain('room-sealed');
  });

  it('adds no door when the room is already open to the rest of the building', () => {
    const doc = ok(addRoom(boxDoc(), rect(1, 2, 3, 2), { type: 'boss', walls: false }));
    expect(doc.doorways).toEqual(boxDoc().doorways);
  });

  it('reports a room nobody can walk into', () => {
    const sealed = ok(addWall(ok(addWall(boxDoc(), { x: 1, y: 4 }, { x: 4, y: 4 }, 'wall')), { x: 4, y: 2 }, { x: 4, y: 3 }, 'wall'));
    const walled = ok(addRoom(sealed, rect(1, 2, 3, 2), { type: 'boss', walls: false }));
    const issue = docIssues(walled).find((i) => i.code === 'room-sealed');
    expect(issue).toMatchObject({ severity: 'warning', room: 'boss-office' });
    expect(issue!.message).toMatch(/Boss office/);
  });

  it('leaves the shipped templates without sealed rooms', () => {
    for (const t of TEMPLATES) expect(docIssues(t.doc()).filter((i) => i.code === 'room-sealed').map((i) => i.message)).toEqual([]);
  });
});

describe('QA-11: painting part of a floor', () => {
  it('paints the same patch again instead of piling up numbered patches', () => {
    let doc = ok(paintArea(boxDoc(), rect(1, 2, 2, 2), 'iso-floor-deck'));
    doc = ok(paintArea(doc, rect(3, 2, 2, 2), 'iso-floor-deck'));
    expect(doc.rooms.map((r) => r.name)).toEqual(['Work floor', 'Work', 'Lobby']);
    expect(floorAt(doc, 4, 3)).toBe('iso-floor-deck');
  });

  it('never makes a patch of a patch, and the newest paint wins', () => {
    let doc = ok(paintArea(boxDoc(), rect(1, 2, 4, 2), 'iso-floor-deck'));
    doc = ok(paintArea(doc, rect(3, 2, 4, 2), 'iso-floor-vinyl'));
    expect(doc.rooms.some((r) => / floor floor/.test(r.name))).toBe(false);
    expect([floorAt(doc, 1, 2), floorAt(doc, 3, 2), floorAt(doc, 6, 2), floorAt(doc, 8, 2)]).toEqual(['iso-floor-deck', 'iso-floor-vinyl', 'iso-floor-vinyl', 'iso-floor-oak']);
  });

  it('counts a numbered patch as part of its room', () => {
    const room = (name: string) => ({ name, rect: rect(1, 1, 1, 1), floor: 'iso-floor-oak', colour: '#fff' });
    const plan = { rooms: [room('Corridor'), room('Corridor floor 2')] };
    expect(isFloorPatch({ name: 'Corridor floor 2' }, plan)).toBe(true);
    expect(isFloorPatch({ name: 'Dance floor 2' }, plan)).toBe(false);
  });

  it('keeps the real room as THE room of its type', () => {
    let doc = fromTemplate('bullpen');
    doc = ok(paintArea(doc, rect(14, 4, 2, 3), 'iso-floor-deck'));
    doc = ok(paintArea(doc, rect(14, 20, 2, 3), 'iso-floor-vinyl'));
    expect(firstRoomOfType(docPlan(doc), 'corridor')?.name).toBe('Corridor');
  });
});

const TURNS: readonly Rotation[] = [90, 180, 270, 0];

describe('QA-27: turning the building all the way round', () => {
  it('brings every template back exactly as it was', () => {
    for (const t of TEMPLATES) {
      const start = t.doc();
      const end = TURNS.reduce((d, o) => ok(rotateBuilding(d, o)), start);
      expect(end).toStrictEqual(start);
    }
  });

  it('turning back one step undoes the turn', () => {
    const start = fromTemplate('big-open-office');
    expect(ok(rotateBuilding(ok(rotateBuilding(start, 180)), 0))).toStrictEqual(start);
  });

  it('keeps the entrance at the same place along the street when the turn is recomputed', () => {
    const start = fromTemplate('small-studio');
    const there = structuredClone(ok(rotateBuilding(start, 180)));
    expect(ok(rotateBuilding(there, 0)).entrance).toEqual(start.entrance);
  });
});

describe('QA-28: templates stay usable after a turn', () => {
  it('finds a tall wall for the planning board when one is free, however far', () => {
    expect(errors(ok(rotateBuilding(fromTemplate('bullpen'), 180)))).toEqual([]);
  });

  it('leaves every template free of errors at every street side (Small studio at Right had a whiteboard error)', () => {
    const found = TEMPLATES.filter((t) => t.id !== 'blank').flatMap((t) => TURNS.map((o) => ({ at: `${t.id} ${o}`, errors: errors(ok(rotateBuilding(t.doc(), o))) })));
    expect(found.filter((f) => f.errors.length > 0)).toEqual([]);
  });

  it('does not block saving because a turn put a tall piece in front of a counter', () => {
    const doc = ok(rotateBuilding(fromTemplate('bullpen'), 270));
    expect(errors(doc)).toEqual([]);
    expect(docIssues(doc).some((i) => i.severity === 'warning' && /in front of/.test(i.message))).toBe(true);
  });
});

describe('QA-29: shrinking the building', () => {
  it('takes the furniture of the rooms it removes with them, and says so', () => {
    const r = resizeSide(fromTemplate('bullpen'), 'west', -8);
    const doc = ok(r);
    const inside = tilesOf(doc.footprint);
    const out = doc.furniture.filter((p) => rectTiles(pieceRect(p)).some((t) => !inside.has(`${t.x},${t.y}`)));
    expect(out).toEqual([]);
    expect(r.ok && r.notes.join(' ')).toMatch(/Archive.*Mail & print.*pieces?/);
  });
});

describe('QA-30: building through furniture', () => {
  it('a new room says which pieces its walls run through', () => {
    const r = addRoom(fromTemplate('bullpen'), rect(9, 39, 4, 4), { type: 'meeting' });
    expect(r.ok && r.notes.join(' ')).toMatch(/walls? (run|runs) through/);
  });

  it('a new wall says which pieces it runs through', () => {
    const r = addWall(fromTemplate('bullpen'), { x: 9, y: 40 }, { x: 20, y: 40 }, 'wall');
    expect(r.ok && r.notes.join(' ')).toMatch(/runs through/);
  });

  it('previews the pieces the new walls would cut through', () => {
    const before = fromTemplate('bullpen');
    const after = ok(addWall(before, { x: 9, y: 40 }, { x: 20, y: 40 }, 'wall'));
    expect(piecesUnderNewWalls(before, after).length).toBeGreaterThan(0);
    expect(piecesUnderNewWalls(boxDoc(), ok(addRoom(boxDoc(), rect(1, 2, 3, 2), { type: 'boss' })))).toEqual([]);
  });

  it('says nothing when the walls are clear', () => {
    const r = addRoom(boxDoc(), rect(1, 2, 3, 2), { type: 'boss' });
    expect(r.ok && r.notes).toEqual([]);
  });
});

describe('QA-32: the select tool selects rooms', () => {
  const click = (tool: SelectTool, api: ReturnType<typeof fakeApi>, x: number, y: number, shift = false): void => {
    tool.down(ptr({ x, y }, { shift }), api);
    tool.up(ptr({ x, y }, { shift }), api);
  };

  it('selects the room under a click on bare floor, Shift adds, a click outside clears', () => {
    const api = fakeApi(boxDoc());
    const tool = new SelectTool();
    click(tool, api, 3, 3);
    expect([...api.selection().rooms]).toEqual(['work']);
    click(tool, api, 3, 8, true);
    expect([...api.selection().rooms].sort()).toEqual(['lobby', 'work']);
    click(tool, api, 30, 30);
    expect(api.selection().rooms.size).toBe(0);
  });
});
