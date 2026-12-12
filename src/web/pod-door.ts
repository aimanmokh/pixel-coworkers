import { isoPoint } from './iso-proj';

/**
 * The huddle pod's door (round 2): a 1 m opening in the front of its round glass wall, on the side
 * facing the room (the middle of its +y side, where podDoor in core/pieces puts the way in),
 * framed by two steel posts.
 */

/** How tall the pod's glass stands (iso-pod5-front), px. */
const POD_GLASS_H = 26;
/** Half the pod door's opening, as an angle on its round wall: a 1 m opening on a 2.5 m radius. */
const POD_DOOR_HALF = 0.5 / 2.5;

/** Screen points where the pod's two door posts meet the floor, left post first. */
export function podDoorPosts(x: number, y: number, w: number, h: number): [[number, number], [number, number]] {
  const [cx, cy, r] = [x + w / 2, y + h / 2, Math.min(w, h) / 2];
  const post = (a: number): [number, number] => {
    const [sx, sy] = isoPoint(cx + r * Math.cos(a), cy + r * Math.sin(a));
    return [Math.round(sx), Math.round(sy)];
  };
  return [post(Math.PI / 2 + POD_DOOR_HALF), post(Math.PI / 2 - POD_DOOR_HALF)];
}

/** A 2 px door post in the glass frame's steel, from the floor to the top rail. */
export function drawDoorPost(ctx: CanvasRenderingContext2D, sx: number, sy: number): void {
  ctx.fillStyle = '#6f7b89';
  ctx.fillRect(sx, sy - POD_GLASS_H, 1, POD_GLASS_H);
  ctx.fillStyle = '#a3aebb';
  ctx.fillRect(sx + 1, sy - POD_GLASS_H, 1, POD_GLASS_H);
}
