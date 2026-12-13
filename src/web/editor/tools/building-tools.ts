import { createDoorTool, type DoorTool } from './door';
import { createEntranceTool } from './entrance';
import { createFloorTool, type FloorTool } from './floor';
import { createFootprintTool, type FootprintTool } from './footprint';
import { createRoomTool, type RoomTool } from './room';
import { createWallTool, type WallTool } from './wall';
import { createWindowTool } from './window';
import type { EditorControls, Tool } from '../api';

/**
 * Builder 2's tools in one place, for the toolbar (builder 4) to register. Each keeps its own
 * options (room type, wall kind, door width, floor finish) behind the typed handle here, so the
 * inspector can show and change them.
 */
export interface BuildingTools {
  readonly footprint: FootprintTool;
  readonly room: RoomTool;
  readonly wall: WallTool;
  readonly door: DoorTool;
  readonly window: Tool;
  readonly floor: FloorTool;
  readonly entrance: Tool;
}

export function createBuildingTools(): BuildingTools {
  return {
    footprint: createFootprintTool(),
    room: createRoomTool(),
    wall: createWallTool(),
    door: createDoorTool(),
    window: createWindowTool(),
    floor: createFloorTool(),
    entrance: createEntranceTool(),
  };
}

/** Make the building tools and register each with the editor (its toolbar shows registered tools). */
export function registerBuildingTools(controls: Pick<EditorControls, 'register'>): BuildingTools {
  const tools = createBuildingTools();
  for (const tool of Object.values(tools) as Tool[]) controls.register(tool);
  return tools;
}

export { rotateBuildingTo, turnBuilding } from './footprint';
