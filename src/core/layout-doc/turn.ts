import { addRotation, boundsOf, invertRotation, planTransform } from './orient';
import type { LayoutDoc, Rotation } from './types';
import { worldPiece, worldWall, worldWindow } from './world';

/**
 * Whole-document transforms in the plan frame. Turning the BUILDING on its site only changes
 * `orientation` (setOrientation): the plan stays as drawn and the street, garden and camera follow
 * in the world frame. `turnPlan` instead redraws the plan itself a quarter turn (the content of the
 * footprint's bounding box turns about it, keeping its top-left corner); with `keepWorld` the
 * orientation turns back by the same amount, so the office on screen does not change.
 */

export function setOrientation(doc: LayoutDoc, orientation: Rotation): LayoutDoc {
  return doc.orientation === orientation ? doc : { ...doc, orientation };
}

export function turnPlan(doc: LayoutDoc, by: Rotation, keepWorld = false): LayoutDoc {
  if (by === 0) return doc;
  const b = boundsOf(doc.footprint);
  const t = planTransform(doc.footprint, by, { x: b.x0, y: b.y0 });
  return {
    ...doc,
    orientation: keepWorld ? addRotation(doc.orientation, invertRotation(by)) : doc.orientation,
    footprint: doc.footprint.map(t.rect),
    rooms: doc.rooms.map((r) => ({ ...r, rects: r.rects.map(t.rect) })),
    walls: doc.walls.map((w) => worldWall(t, w)),
    doorways: doc.doorways.map(t.tile),
    windows: doc.windows.map((w) => worldWindow(t, w)),
    entrance: t.tile(doc.entrance),
    ...(doc.gates ? { gates: doc.gates.map(t.slot) } : {}),
    ...(doc.standing ? { standing: doc.standing.map(t.slot) } : {}),
    ...(doc.walkways ? { walkways: doc.walkways.map(t.rect) } : {}),
    furniture: doc.furniture.map((p) => ({ id: p.id, ...worldPiece(t, p) })),
  };
}
