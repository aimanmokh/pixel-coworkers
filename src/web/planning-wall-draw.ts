import { alongWall, planningLayout, type PlanningWall } from '../core/planning-wall';
import { drawPinboard, PIN_W } from './eng-wall';
import { statusAlarm } from './eng-room';
import { clockFrame, faceOf, faceQuad, hangSprite, type WallFace } from './wall-face';
import { boardCount, boardRows } from './whiteboard';
import { placeBoardWriting } from './whiteboard-text';
import type { WorldState } from './world';

/**
 * Engineering's planning wall drawn on whichever tall wall it hangs on (core/planning-wall): the
 * whiteboard, big again (client request), the build status screen with the team's clock above it
 * and the pinboard of files, spaced evenly along the stretch (planningLayout). Every part is drawn
 * for its face: quads through the face's own points, sprites re-sheared for the left wall (so their
 * light stays top-left), the pinboard stepped along the slope. The board's rows are written later
 * at screen resolution in a plain font (whiteboard-text); here it is the board itself.
 */

/** Whiteboard 0.5 to 2.8 m up: a floor-to-head whiteboard wall, its white face 38 px tall. */
const BOARD_LOW = 9;
const BOARD_HIGH = 51;
const FRAME_PX = 2;
/** The writing keeps this far inside the white (px up and down, tiles along). */
const WRITE_IN_PX = 1;
const WRITE_IN = 0.12;
const TRAY_IN = 0.25;
/** The status screen's glass spans about 11..30 px up; the pinboard beside it matches, and the clock hangs over the screen. */
const STATUS_H = 11;
const PINBOARD_TOP = STATUS_H + 20;
const CLOCK_H = 33;
/** Status screen 24 px and pinboard PIN_W px along the wall, in tiles (16 px each on screen). */
const WIDTHS = { status: 24 / 16, pinboard: PIN_W / 16 } as const;

export function drawPlanningWall(ctx: CanvasRenderingContext2D, wall: PlanningWall, w: WorldState): void {
  const face = faceOf(wall.side);
  const l = planningLayout(wall, WIDTHS);
  const t = (u: number): number => alongWall(wall, u);
  drawWhiteboard(ctx, face, t(l.board[0]), t(l.board[1]), w);
  hangSprite(ctx, face, 'iso-status-board', t(l.status), STATUS_H, { frame: boardFrame(w.build, w.t), ...(statusAlarm(w) ?? {}) });
  hangSprite(ctx, face, 'iso-wall-clock', t(l.clock), CLOCK_H, { frame: clockFrame(face, w.hour) });
  const [ox, oy] = face.at(t(l.pinboard - WIDTHS.pinboard / 2), PINBOARD_TOP);
  drawPinboard(ctx, ox, oy, w.files, w.build, face.slope);
}

/** The board between tile coordinates `a` (screen-left end) and `b` (screen-right end). */
function drawWhiteboard(ctx: CanvasRenderingContext2D, face: WallFace, a: number, b: number, w: WorldState): void {
  const d = face.slope;
  faceQuad(ctx, face, a, b, BOARD_LOW, BOARD_HIGH, '#4f4a56');
  faceQuad(ctx, face, a + d * 0.06, b - d * 0.06, BOARD_LOW + FRAME_PX, BOARD_HIGH - FRAME_PX, '#f7f5ee', false);
  faceQuad(ctx, face, a + d * TRAY_IN, b - d * TRAY_IN, BOARD_LOW - 2, BOARD_LOW, '#8a8590', false);
  const top = BOARD_HIGH - FRAME_PX - WRITE_IN_PX;
  const bottom = BOARD_LOW + FRAME_PX + WRITE_IN_PX;
  const origin = face.at(a + d * WRITE_IN, top);
  const end = face.at(b - d * WRITE_IN, top);
  placeBoardWriting({
    origin,
    width: end[0] - origin[0],
    height: top - bottom,
    slope: face.slope,
    rows: boardRows(w.boardTodos, { doneAt: w.eng.doneAt, now: w.t }),
    count: boardCount(w.boardTodos),
    t: w.t,
  });
}

/** Status board frames: 0 idle, 1 running, 2 pass, 3 fail; 4 and 5 are running/fail with the lamp off (blink). */
function boardFrame(build: WorldState['build'], t: number): number {
  const off = Math.floor(t / 500) % 2 === 1;
  if (build === 'running') return off ? 4 : 1;
  if (build === 'fail') return off ? 5 : 3;
  return build === 'pass' ? 2 : 0;
}
