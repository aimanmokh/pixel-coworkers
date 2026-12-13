import { done, roomDocAt, type OpResult } from '../../../core/editor/building-ops';
import { piecesUnderNewWalls } from '../../../core/editor/building-doors';
import { snapRoomRect } from '../../../core/editor/building-snap';
import { addRoom, deleteRoom, mergeRooms, splitRoom, type NewRoom } from '../../../core/editor/building-rooms';
import type { DocId, LayoutDoc, RoomType } from '../../../core/layout-doc/types';
import type { EditorApi, Tool, ToolPointer } from '../api';
import { COLOURS, fillRects, preview, ROOM_PICKED, moveDrag, rectBetween, runOp, sameTile, startDrag, type Drag } from './common';

/**
 * The room tool (R): drag a rectangle to make a room (walled in unless the options say not); click
 * a room to select it (Shift adds); M merges the selected rooms; Delete removes them; Alt-drag a
 * line across a room to split it there (a wall with a door goes on the line). While dragging, pieces
 * the new walls would cut through are shown in red.
 */

export interface RoomOptions {
  readonly type: RoomType;
  readonly name?: string;
  readonly walls: boolean;
}

export interface RoomTool extends Tool {
  options(): RoomOptions;
  setOptions(o: Partial<RoomOptions>): void;
}

/** A split line from a drag: along whichever axis it moved further, through where it started. */
function splitLine(d: Drag): { axis: 'x' | 'y'; at: number } {
  return Math.abs(d.to.x - d.from.x) >= Math.abs(d.to.y - d.from.y) ? { axis: 'x', at: d.from.y } : { axis: 'y', at: d.from.x };
}

function finishDrag(d: Drag, p: ToolPointer, api: EditorApi, opts: RoomOptions): void {
  const doc = api.doc();
  const room = roomDocAt(doc, d.from);
  if (sameTile(d.from, d.to) && !d.erase) {
    if (room) api.select({ rooms: [room.id] }, p.shift ? 'toggle' : 'replace');
    else if (!p.shift) api.select({}, 'replace');
    return;
  }
  if (d.erase) {
    if (!room) return void api.say('Start the split line inside a room.');
    const { axis, at } = splitLine(d);
    runOp(api, `Split ${room.name}`, (x) => splitRoom(x, room.id, axis, at));
    return;
  }
  const props: NewRoom = { type: opts.type, walls: opts.walls, ...(opts.name ? { name: opts.name } : {}) };
  const before = new Set(doc.rooms.map((r) => r.id));
  const drawn = rectBetween(d.from, d.to);
  const area = api.snap.walls ? snapRoomRect(doc, drawn) : drawn;
  if (runOp(api, 'Add room', (x) => addRoom(x, area, props))) {
    const added = api.doc().rooms.find((r) => !before.has(r.id));
    if (added) api.select({ rooms: [added.id] }, 'replace');
  }
}

function deleteRooms(doc: LayoutDoc, ids: readonly DocId[]): OpResult {
  return ids.reduce<OpResult>((r, id) => (r.ok ? deleteRoom(r.doc, id) : r), done(doc));
}

function roomKeys(e: KeyboardEvent, api: EditorApi): boolean {
  const ids = [...api.selection().rooms];
  if (e.key === 'm' || e.key === 'M') {
    if (ids.length < 2) api.say('Select two or more rooms (Shift-click) to merge them.');
    else if (runOp(api, 'Merge rooms', (d) => mergeRooms(d, ids))) api.select({ rooms: [ids[0]!] }, 'replace');
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length > 0) {
    runOp(api, ids.length > 1 ? 'Delete rooms' : 'Delete room', (d) => deleteRooms(d, ids));
    api.select({}, 'replace');
    return true;
  }
  return false;
}

export function createRoomTool(initial: Partial<RoomOptions> = {}): RoomTool {
  let opts: RoomOptions = { type: 'work', walls: true, ...initial };
  let drag: Drag | null = null;
  return {
    id: 'room',
    label: 'Room',
    shortcut: 'R',
    options: () => opts,
    setOptions: (o) => {
      opts = { ...opts, ...o };
    },
    deactivate: (api) => {
      drag = null;
      api.redraw();
    },
    down(p, api) {
      if (p.button !== 0 && p.button !== 2) return false;
      drag = startDrag(p);
      api.redraw();
      return true;
    },
    move(p, api) {
      if (!drag) return false;
      const next = moveDrag(drag, p);
      if (next !== drag) {
        drag = next;
        api.redraw();
      }
      return true;
    },
    up(p, api) {
      if (!drag) return false;
      const d = drag;
      drag = null;
      finishDrag(d, p, api, opts);
      api.redraw();
      return true;
    },
    keydown: roomKeys,
    draw(ctx, api, poly) {
      const doc = api.doc();
      const picked = doc.rooms.filter((r) => api.selection().rooms.has(r.id));
      fillRects(ctx, poly, picked.flatMap((r) => r.rects), ROOM_PICKED.fill, ROOM_PICKED.line);
      if (!drag || sameTile(drag.from, drag.to)) return;
      if (drag.erase) {
        const { axis, at } = splitLine(drag);
        const line = axis === 'x' ? { x: Math.min(drag.from.x, drag.to.x), y: at, w: Math.abs(drag.to.x - drag.from.x) + 1, h: 1 } : { x: at, y: Math.min(drag.from.y, drag.to.y), w: 1, h: Math.abs(drag.to.y - drag.from.y) + 1 };
        fillRects(ctx, poly, [line], COLOURS.remove, COLOURS.removeLine);
      } else {
        const drawn = rectBetween(drag.from, drag.to);
        const area = api.snap.walls ? snapRoomRect(doc, drawn) : drawn;
        fillRects(ctx, poly, [area], COLOURS.add, COLOURS.addLine);
        const after = opts.walls ? preview(api, (x) => addRoom(x, area, { type: opts.type, walls: true })) : null;
        if (after) fillRects(ctx, poly, piecesUnderNewWalls(doc, after), COLOURS.remove, COLOURS.removeLine);
      }
    },
  };
}
