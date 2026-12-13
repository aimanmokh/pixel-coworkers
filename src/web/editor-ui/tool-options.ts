import type { ToolId } from '../editor/api';
import type { BuildingTools } from '../editor/tools/building-tools';
import { el } from './dom';
import { floorSwatches, group, head, roomTypeSelect, segmented } from './inspector-parts';

/**
 * The options of the active building tool, shown in the inspector while nothing is selected:
 * the room tool's type and walls, the wall tool's kind, the door tool's width, the floor tool's
 * finish. They change the tool (builder 2's handles), not the draft.
 */

export const ABOUT: Partial<Record<ToolId, string>> = {
  footprint: 'Drag to add to the building, Alt-drag to cut away, drag an outer edge to resize. Shift-click corners for an outline, Enter closes it.',
  window: 'Click an outside wall to add a window, or drag along it for a longer one. Alt-click or right-click a window to remove it. Only the back and left walls show them.',
  entrance: 'Click a tile on the street side for the front door.',
};

/** A signature of the options, so the inspector knows when to redraw them. */
export function optionsStamp(t: BuildingTools): string {
  return JSON.stringify([t.room.options(), t.wall.kind(), t.door.width(), t.floor.finish()]);
}

export function toolOptions(tool: ToolId, t: BuildingTools): HTMLElement[] | null {
  if (tool === 'room') {
    const o = t.room.options();
    const walls = el('input', { type: 'checkbox', id: 'ed-opt-walls', checked: o.walls, attrs: { 'data-fid': 'opt-walls' } });
    walls.addEventListener('change', () => t.room.setOptions({ walls: walls.checked }));
    return [head('Room tool', 'Drag a rectangle to make a room. M merges selected rooms, Alt-drag splits one.'),
      el('div', { className: 'ed-field' }, el('label', { htmlFor: 'ed-opt-type', textContent: 'New rooms are' }), roomTypeSelect('ed-opt-type', o.type, (type) => t.room.setOptions({ type }))),
      el('label', { className: 'ed-check', htmlFor: 'ed-opt-walls' }, walls, el('span', { textContent: 'Build walls round new rooms' }))];
  }
  if (tool === 'wall') return [head('Wall tool', 'Drag along tiles to build a wall. Alt-drag erases.'), group('Kind', segmented('Wall kind', [['wall', 'Solid'], ['glass', 'Glass'], ['frosted', 'Frosted']] as const, t.wall.kind(), (k) => t.wall.setKind(k), 'wall'))];
  if (tool === 'door') return [head('Doorway tool', 'Click a wall to cut a doorway, click one to close it. Shift makes it one tile.'), group('Width', segmented('Doorway width', [[1, 'One tile'], [2, 'Two tiles']] as const, t.door.width(), (w) => t.door.setWidth(w), 'door'))];
  if (tool === 'floor') return [head('Floor tool', 'Click a room to lay this finish in all of it, or drag a rectangle.'), floorSwatches(t.floor.finish(), (f) => t.floor.setFinish(f))];
  const about = ABOUT[tool];
  return about ? [head(tool === 'footprint' ? 'Building tool' : tool === 'window' ? 'Window tool' : 'Entrance tool', about)] : null;
}
