import { describe, expect, it } from 'vitest';
import { tilesOf } from '../src/core/editor/polygon';
import { streetEdge, undo, type LayoutDoc } from '../src/core/layout-doc';
import type { Tool, ToolPointer } from '../src/web/editor/api';
import { EditorController } from '../src/web/editor/editor';
import { createBuildingTools, registerBuildingTools } from '../src/web/editor/tools/building-tools';
import { boxDoc, rect } from './helpers/building-docs';
import { fakeApi, key, ptr, type FakeApi } from './helpers/fake-editor-api';

function drag(tool: Tool, api: FakeApi, from: ToolPointer, to: ToolPointer): void {
  tool.down?.(from, api);
  tool.move?.(to, api);
  tool.up?.(to, api);
}

const onStreet = (doc: LayoutDoc): boolean => streetEdge(doc).some((t) => t.x === doc.entrance.x && t.y === doc.entrance.y);

describe('footprint tool', () => {
  it('adds a dragged rect, and cuts one away with Alt', () => {
    const api = fakeApi(boxDoc());
    const { footprint } = createBuildingTools();
    drag(footprint, api, ptr({ x: 11, y: 2 }), ptr({ x: 13, y: 4 }));
    expect(tilesOf(api.doc().footprint).size).toBe(89);
    drag(footprint, api, ptr({ x: 11, y: 2 }, { alt: true }), ptr({ x: 13, y: 4 }, { alt: true }));
    expect(tilesOf(api.doc().footprint).size).toBe(80);
    expect(api.history().undo).toHaveLength(2);
  });

  it('says why a cut was refused and changes nothing', () => {
    const api = fakeApi(boxDoc());
    const { footprint } = createBuildingTools();
    drag(footprint, api, ptr({ x: 5, y: 2 }, { alt: true }), ptr({ x: 5, y: 9 }, { alt: true }));
    expect(api.doc()).toBe(api.history().doc);
    expect(api.history().undo).toHaveLength(0);
    expect(api.said.at(-1)).toMatch(/one piece/);
  });

  it('pushes the street side out when its edge is dragged', () => {
    const api = fakeApi(boxDoc());
    const { footprint } = createBuildingTools();
    drag(footprint, api, ptr({ x: 4, y: 9 }, { at: [4.5, 9.9] }), ptr({ x: 4, y: 11 }, { at: [4.5, 11.9] }));
    expect(api.doc().footprint).toEqual([rect(1, 2, 10, 10)]);
    expect(onStreet(api.doc())).toBe(true);
  });

  it('turns the building with ] and [, moving the entrance in the same undo step', () => {
    const api = fakeApi(boxDoc());
    const { footprint } = createBuildingTools();
    for (const want of [90, 180, 270, 0]) {
      footprint.keydown?.(key(']'), api);
      expect(api.doc().orientation).toBe(want);
      expect(onStreet(api.doc())).toBe(true);
    }
    footprint.keydown?.(key('['), api);
    expect(api.doc().orientation).toBe(270);
    expect(undo(api.history()).doc.orientation).toBe(0);
  });

  it('draws an outline from Shift-clicked corners and Enter', () => {
    const api = fakeApi(boxDoc());
    const { footprint } = createBuildingTools();
    for (const [x, y] of [[1, 2], [11, 2], [11, 8], [1, 8]] as const) footprint.down?.(ptr({ x, y }, { shift: true, at: [x, y] }), api);
    expect(footprint.corners()).toHaveLength(4);
    footprint.keydown?.(key('Enter'), api);
    expect(api.doc().footprint).toEqual([rect(1, 2, 10, 6)]);
    expect(footprint.corners()).toHaveLength(0);
  });
});

describe('room tool', () => {
  it('draws a room of the chosen type and selects it', () => {
    const api = fakeApi(boxDoc(), { walls: false, pieces: false });
    const { room } = createBuildingTools();
    room.setOptions({ type: 'meeting', walls: false });
    drag(room, api, ptr({ x: 8, y: 2 }), ptr({ x: 10, y: 4 }));
    const added = api.doc().rooms.at(-1)!;
    expect(added).toMatchObject({ type: 'meeting', rects: [rect(8, 2, 3, 3)] });
    expect([...api.selection().rooms]).toEqual([added.id]);
  });

  it('pulls a room side that stops one tile short of a wall to meet it, with wall snap on', () => {
    const api = fakeApi(boxDoc());
    const { room } = createBuildingTools();
    room.setOptions({ type: 'meeting', walls: false });
    drag(room, api, ptr({ x: 8, y: 2 }), ptr({ x: 10, y: 4 }));
    expect(api.doc().rooms.at(-1)!.rects).toEqual([rect(8, 2, 3, 4)]);
  });

  it('selects rooms by click and merges them with M', () => {
    const api = fakeApi(boxDoc());
    const { room } = createBuildingTools();
    drag(room, api, ptr({ x: 2, y: 8 }), ptr({ x: 2, y: 8 }));
    drag(room, api, ptr({ x: 2, y: 3 }, { shift: true }), ptr({ x: 2, y: 3 }, { shift: true }));
    expect([...api.selection().rooms]).toEqual(['lobby', 'work']);
    room.keydown?.(key('m'), api);
    expect(api.doc().rooms).toHaveLength(1);
  });

  it('splits a room along an Alt-dragged line', () => {
    const api = fakeApi(boxDoc());
    const { room } = createBuildingTools();
    drag(room, api, ptr({ x: 5, y: 2 }, { alt: true }), ptr({ x: 5, y: 5 }, { alt: true }));
    expect(api.doc().rooms).toHaveLength(3);
  });

  it('deletes the selected room', () => {
    const api = fakeApi(boxDoc());
    const { room } = createBuildingTools();
    drag(room, api, ptr({ x: 2, y: 3 }), ptr({ x: 2, y: 3 }));
    room.keydown?.(key('Delete'), api);
    expect(api.doc().rooms.map((r) => r.id)).toEqual(['lobby']);
  });
});

describe('wall, door, window, floor and entrance tools', () => {
  it('builds and erases walls', () => {
    const api = fakeApi(boxDoc());
    const { wall } = createBuildingTools();
    wall.setKind('glass');
    drag(wall, api, ptr({ x: 4, y: 2 }), ptr({ x: 4, y: 5 }));
    expect(api.doc().walls.at(-1)).toEqual({ x: 4, y: 2, len: 4, axis: 'y', kind: 'glass' });
    drag(wall, api, ptr({ x: 4, y: 2 }, { button: 2 }), ptr({ x: 4, y: 5 }, { button: 2 }));
    expect(api.doc().walls).toHaveLength(1);
  });

  it('closes a one-tile gap at the ends of a wall with wall snap on, and not with it off', () => {
    const on = fakeApi(boxDoc());
    const off = fakeApi(boxDoc(), { walls: false, pieces: false });
    for (const api of [on, off]) {
      const { wall } = createBuildingTools();
      drag(wall, api, ptr({ x: 4, y: 3 }), ptr({ x: 4, y: 4 }));
    }
    expect(on.doc().walls.at(-1)).toMatchObject({ x: 4, y: 2, len: 4, axis: 'y' });
    expect(off.doc().walls.at(-1)).toMatchObject({ x: 4, y: 3, len: 2, axis: 'y' });
  });

  it('cuts a door into a wall, closes it again, and refuses one off a wall', () => {
    const api = fakeApi(boxDoc());
    const { door } = createBuildingTools();
    door.down?.(ptr({ x: 2, y: 6 }, { at: [2.8, 6.5] }), api);
    expect(api.doc().doorways.slice(2)).toEqual([{ x: 2, y: 6 }, { x: 3, y: 6 }]);
    door.down?.(ptr({ x: 2, y: 6 }), api);
    expect(api.doc().doorways).toHaveLength(2);
    door.down?.(ptr({ x: 2, y: 3 }), api);
    expect(api.said.at(-1)).toMatch(/wall/);
  });

  it('glazes a dragged run of outer wall, and takes a pane out with Alt', () => {
    const api = fakeApi(boxDoc());
    const { window } = createBuildingTools();
    drag(window, api, ptr({ x: 10, y: 3 }, { at: [10.95, 3.5] }), ptr({ x: 10, y: 5 }, { at: [10.95, 5.5] }));
    expect(api.doc().windows.at(-1)).toEqual({ x: 10, y: 3, len: 3, side: 'east' });
    drag(window, api, ptr({ x: 10, y: 4 }, { at: [10.95, 4.5], alt: true }), ptr({ x: 10, y: 4 }, { at: [10.95, 4.5], alt: true }));
    expect(api.doc().windows.filter((w) => w.side === 'east')).toEqual([{ x: 10, y: 3, len: 1, side: 'east' }, { x: 10, y: 5, len: 1, side: 'east' }]);
  });

  it('paints a room by click and an area by drag', () => {
    const api = fakeApi(boxDoc());
    const { floor } = createBuildingTools();
    floor.setFinish('iso-floor-vinyl');
    floor.down?.(ptr({ x: 2, y: 8 }), api);
    floor.up?.(ptr({ x: 2, y: 8 }), api);
    expect(api.doc().rooms.find((r) => r.id === 'lobby')!.floor).toBe('iso-floor-vinyl');
    drag(floor, api, ptr({ x: 1, y: 2 }), ptr({ x: 2, y: 3 }));
    expect(api.doc().rooms[0]!.rects).toEqual([rect(1, 2, 2, 2)]);
  });

  it('moves the entrance only along the street side', () => {
    const api = fakeApi(boxDoc());
    const { entrance } = createBuildingTools();
    entrance.down?.(ptr({ x: 8, y: 9 }), api);
    expect(api.doc().entrance).toEqual({ x: 8, y: 9 });
    entrance.down?.(ptr({ x: 8, y: 5 }), api);
    expect(api.doc().entrance).toEqual({ x: 8, y: 9 });
    expect(api.said.at(-1)).toMatch(/street/);
  });
});

describe('registering with the editor', () => {
  it('puts every building tool on the real controller, which drives them', () => {
    const controls = new EditorController(boxDoc());
    const tools = registerBuildingTools(controls);
    for (const id of ['footprint', 'room', 'wall', 'door', 'window', 'floor', 'entrance'] as const) {
      controls.setTool(id);
      expect(controls.tool()).toBe(id);
    }
    controls.setTool('floor');
    tools.floor.setFinish('iso-floor-vinyl');
    controls.pointerDown(ptr({ x: 2, y: 8 }));
    controls.pointerUp(ptr({ x: 2, y: 8 }));
    expect(controls.doc().rooms.find((r) => r.id === 'lobby')!.floor).toBe('iso-floor-vinyl');
    expect(controls.undoLabel()).toBe('Paint floor');
    controls.setTool('footprint');
    controls.keydown(key(']'));
    expect(controls.doc().orientation).toBe(90);
    expect(onStreet(controls.doc())).toBe(true);
    controls.undo();
    expect(controls.doc().orientation).toBe(0);
  });
});
