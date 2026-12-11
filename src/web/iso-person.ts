import { drawSprite, frameCount, hasSprite, type Recolor } from './atlas';
import { personRecolor } from './body';
import type { Character } from './character';
import { frontFace } from './face';
import { projectWorld } from './iso-proj';
import { hashString, type Palette, type Pose } from './person';
import { SPRITES } from './sprites/index';
import { ISO_EXTRA_FACE_BOB, ISO_HAIR_OFFSET } from './sprites/iso-people-extra';

/** Isometric people: body sprite by pose, a hair style per person, and the code-drawn face. */

type IsoView = 'se' | 'ne';

/** Where the code-drawn face sits on the "se" sprites: 6 px up from the top-down face rows... */
const FACE_DY = -6;
/** ...plus the per-frame body bob from the iso people sheets. */
const FACE_BOB: Readonly<Record<string, readonly number[]>> = {
  'iso-person-idle-se': [0, 1],
  'iso-person-walk-se': [1, 0, 1, 0],
  'iso-person-sit-idle-se': [3, 4],
  'iso-person-raise-hand-se': [0, 0],
  'iso-person-cheer-se': [1, -1, 0],
  'iso-person-carry-se': [1, 0, 1, 0],
  'iso-person-phone-se': [0, 0],
  'iso-person-think-se': [0, 0],
  ...ISO_EXTRA_FACE_BOB,
};

const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'spiky'] as const;

function timedFrame(name: string, now: number): number {
  const s = SPRITES.get(name);
  const n = s?.frames.length ?? 1;
  return s?.fps ? Math.floor((now / 1000) * s.fps) % n : 0;
}

function isoFacing(p: Pose): { view: IsoView; flip: boolean } {
  switch (p.dir) {
    case 'up':
      return { view: 'ne', flip: false };
    case 'left':
      return { view: 'ne', flip: true };
    case 'down':
      return { view: 'se', flip: true };
    default:
      return { view: 'se', flip: false };
  }
}

const STANDING_SE: Partial<Record<string, string>> = {
  raise: 'iso-person-raise-hand-se',
  cheer: 'iso-person-cheer-se',
  phone: 'iso-person-phone-se',
  chin: 'iso-person-think-se',
  facepalm: 'iso-person-think-se',
  cup: 'iso-person-drink-se',
  write: 'iso-person-point-se',
  reach: 'iso-person-point-se',
};

function seatedName(p: Pose, view: IsoView): string {
  const typing = p.arms === 'type' || p.arms === 'write';
  if (view === 'ne') return typing ? 'iso-person-sit-type-ne' : 'iso-person-sit-idle-ne';
  if (typing) return 'iso-person-sit-type-se';
  if (p.arms === 'raise' || p.arms === 'cheer') return 'iso-person-sit-talk-se';
  return 'iso-person-sit-idle-se';
}

function bodyName(p: Pose, view: IsoView): string {
  if (p.moving) {
    const carrying = p.arms === 'box' || p.arms === 'hold' || p.arms === 'folder';
    return carrying && view === 'se' ? 'iso-person-carry-se' : `iso-person-walk-${view}`;
  }
  const wanted = p.seated ? seatedName(p, view) : (view === 'se' && STANDING_SE[p.arms]) || `iso-person-idle-${view}`;
  return hasSprite(wanted) ? wanted : p.seated && view === 'ne' ? 'iso-person-sit-type-ne' : `iso-person-idle-${view}`;
}

function drawHair(ctx: CanvasRenderingContext2D, c: Character, name: string, view: IsoView, frame: number, x: number, y: number, flip: boolean, recolor: Recolor): void {
  const offset = ISO_HAIR_OFFSET[name]?.[frame];
  if (!offset) return;
  const style = HAIR_STYLES[hashString(`${c.sid}:hair`) % HAIR_STYLES.length]!;
  const hair = `iso-hair-${style}-${view}`;
  if (!hasSprite(hair)) return;
  const [dx, dy] = offset;
  drawSprite(ctx, hair, x + (flip ? -dx : dx), y + dy, { flip, recolor, recolorKey: c.sid });
}

function drawFace(ctx: CanvasRenderingContext2D, p: Pose, name: string, frame: number, x: number, y: number, flip: boolean): void {
  const bob = FACE_BOB[name]?.[frame];
  if (bob === undefined || p.headDown) return;
  for (const [fx, fy, w, h, color] of frontFace(p.face ?? 'neutral', p.blink, 0)) {
    const ox = flip ? -(fx + 1) - w : fx + 1;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) + ox, Math.round(y) + fy + FACE_DY + bob, w, h);
  }
}

/** Draw a person at the iso position of their feet. Falls back to the top-down sprite sheet. */
export function drawIsoPerson(ctx: CanvasRenderingContext2D, c: Character, p: Pose, now: number, drawFallback: (x: number, y: number) => void): void {
  const [x, y] = projectWorld(c.x, c.y);
  ctx.fillStyle = 'rgba(20,14,30,0.28)';
  ctx.fillRect(Math.round(x) - 6, Math.round(y) - 1, 12, 3);
  const { view, flip } = isoFacing(p);
  const name = bodyName(p, view);
  if (!hasSprite(name)) {
    drawFallback(x, y);
    return;
  }
  const recolor: Recolor = personRecolor(c.palette as Palette);
  const top = y - (p.moving ? 0 : p.lift);
  const frame = p.moving ? p.step % Math.max(1, frameCount(name)) : timedFrame(name, now);
  const hairFirst = name === 'iso-person-phone-se';
  if (hairFirst) drawHair(ctx, c, name, view, frame, x, top, flip, recolor);
  drawSprite(ctx, name, x, top, { frame, flip, recolor, recolorKey: c.sid });
  if (!hairFirst) drawHair(ctx, c, name, view, frame, x, top, flip, recolor);
  if (view === 'se') drawFace(ctx, p, name, frame, x, top, flip);
}
