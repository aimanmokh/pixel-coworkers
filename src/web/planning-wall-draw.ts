import type { PlanningWall, WallSpan } from '../core/planning-wall';
import { drawPinboard, PIN_W } from './eng-wall';
import { statusAlarm } from './eng-room';
import { faceOf, faceQuad, hangSprite, rightward, screenEnds, spanMiddle, type WallFace } from './wall-face';
import { boardSpan, boardSummary, drawBoardSummary } from './whiteboard';
import type { WorldState } from './world';

/**
 * Engineering's planning wall drawn on whichever tall wall it hangs on (core/planning-wall): the
 * whiteboard with the plan summed up on it, the build status screen and the pinboard of files.
 * Every part is drawn for its face: quads through the face's own points, text and cards stepped
 * along its slope, the status screen mirrored onto the left wall. Same sizes on both walls.
 */

/** Whiteboard about 2.2 x 1 m, hung 0.9 to 1.9 m up. */
const BOARD_LOW = 18;
const BOARD_HIGH = 38;
/** The status screen's glass spans these heights on the wall; the pinboard beside it matches. */
const STATUS_H = 13;
const PINBOARD_TOP = STATUS_H + 19;
/** How far in from the board's ends the frame's inner edge, the writing and the tray sit (tiles). */
const RIM = 0.08;
const MARGIN = 0.15;
const TRAY_IN = 0.2;

export function drawPlanningWall(ctx: CanvasRenderingContext2D, wall: PlanningWall, w: WorldState): void {
  const face = faceOf(wall.side);
  drawWhiteboard(ctx, face, wall.board, w);
  hangSprite(ctx, face, 'iso-status-board', spanMiddle(wall.light), STATUS_H, { frame: boardFrame(w.build, w.t), ...(statusAlarm(w) ?? {}) });
  const [ox, oy] = face.at(spanMiddle(wall.files) - rightward(face) * (PIN_W / 32), PINBOARD_TOP);
  drawPinboard(ctx, ox, oy, w.files, w.build, face.slope);
}

function drawWhiteboard(ctx: CanvasRenderingContext2D, face: WallFace, span: WallSpan, w: WorldState): void {
  const [from, to] = boardSpan(span.from, span.len);
  const [l, r] = screenEnds(face, from, to);
  const d = rightward(face);
  faceQuad(ctx, face, l, r, BOARD_LOW, BOARD_HIGH, '#5b5560');
  faceQuad(ctx, face, l + d * RIM, r - d * RIM, BOARD_LOW + 2, BOARD_HIGH - 2, '#f4f1e8', false);
  const [ox, oy] = face.at(l + d * MARGIN, BOARD_HIGH - 4);
  drawBoardSummary(ctx, boardSummary(w.boardTodos, { doneAt: w.eng.doneAt, now: w.t }), ox, oy, w.t, face.slope);
  faceQuad(ctx, face, l + d * TRAY_IN, r - d * TRAY_IN, BOARD_LOW - 2, BOARD_LOW, '#8a8590', false);
}

/** Status board frames: 0 idle, 1 running, 2 pass, 3 fail; 4 and 5 are running/fail with the lamp off (blink). */
function boardFrame(build: WorldState['build'], t: number): number {
  const off = Math.floor(t / 500) % 2 === 1;
  if (build === 'running') return off ? 4 : 1;
  if (build === 'fail') return off ? 5 : 3;
  return build === 'pass' ? 2 : 0;
}
