import { drawSprite, frameCount, hasSprite, type Recolor } from './atlas';
import { personRecolor } from './body';
import type { Palette as PersonPalette } from './person';
import { frontFace } from './face';
import { projectWorld } from './iso-proj';
import { hashString, type Palette, type Pose } from './person';
import { SPRITES } from './sprites/index';
import { ISO_EXTRA_FACE_BOB, ISO_HAIR_OFFSET } from './sprites/iso-people-extra';

/** Isometric people: body sprite by pose, a hair style per person, and the code-drawn face. */

export type IsoView = 'se' | 'ne';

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

/** Anyone drawn as a person: a session, a hire, or the boss. */
export interface Figure {
  readonly sid: string;
  readonly palette: PersonPalette;
  readonly x: number;
  readonly y: number;
  readonly badge?: string | null;
}

/** When each person's current animation started, so loops begin at frame 0 and people never move in lockstep. */
const started = new Map<string, { name: string; since: number }>();

function timedFrame(sid: string, name: string, now: number): number {
  const s = SPRITES.get(name);
  const n = s?.frames.length ?? 1;
  if (!s?.fps) return 0;
  let at = started.get(sid);
  if (!at || at.name !== name) {
    if (started.size > 500) started.clear();
    at = { name, since: now - (hashString(`${sid}:phase`) % 700) };
    started.set(sid, at);
  }
  return Math.floor(((now - at.since) / 1000) * s.fps) % n;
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
  if (p.headDown) return 'iso-person-sit-sleep-se';
  if (typing) return 'iso-person-sit-type-se';
  if (p.arms === 'cheer') return 'iso-person-sit-talk-se';
  return 'iso-person-sit-idle-se';
}

export function bodyName(p: Pose, view: IsoView): string {
  if (p.moving) {
    const carrying = p.arms === 'box' || p.arms === 'hold' || p.arms === 'folder';
    return carrying && view === 'se' ? 'iso-person-carry-se' : `iso-person-walk-${view}`;
  }
  const wanted = p.seated ? seatedName(p, view) : (view === 'se' && STANDING_SE[p.arms]) || `iso-person-idle-${view}`;
  return hasSprite(wanted) ? wanted : p.seated && view === 'ne' ? 'iso-person-sit-type-ne' : `iso-person-idle-${view}`;
}

function drawHair(ctx: CanvasRenderingContext2D, c: Figure, name: string, view: IsoView, frame: number, x: number, y: number, flip: boolean, recolor: Recolor): void {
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
  if (bob === undefined) return;
  for (const [fx, fy, w, h, color] of frontFace(p.face ?? 'neutral', p.blink, 0)) {
    const ox = flip ? -(fx + 1) - w : fx + 1;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) + ox, Math.round(y) + fy + FACE_DY + bob, w, h);
  }
}

/** A hand held up high while seated (asking you something): drawn over the seated body, in the shirt and skin colours. */
function drawRaisedHand(ctx: CanvasRenderingContext2D, c: Figure, x: number, y: number, bob: number, flip: boolean): void {
  const px = (ox: number, oy: number, w: number, h: number, colour: string): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(Math.round(x) + (flip ? -ox - w : ox), Math.round(y) + oy + bob, w, h);
  };
  px(4, -24, 4, 10, '#2a2233');
  px(5, -23, 2, 9, c.palette.shirt);
  px(5, -26, 3, 3, '#2a2233');
  px(5, -25, 2, 2, c.palette.skin);
}

/** A small badge on the chest in the lead's colour, so a team reads as a team. */
function drawBadge(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, bob: number, flip: boolean): void {
  const left = Math.round(x) + (flip ? -4 : 1);
  ctx.fillStyle = '#2a2233';
  ctx.fillRect(left, Math.round(y) - 17 + bob, 4, 4);
  ctx.fillStyle = '#fbf6ee';
  ctx.fillRect(left + 1, Math.round(y) - 16 + bob, 2, 2);
  ctx.fillStyle = colour;
  ctx.fillRect(left + 1, Math.round(y) - 16 + bob, 2, 1);
}

/** Draw a person at the iso position of their feet. Falls back to the top-down sprite sheet. */
export function drawIsoPerson(ctx: CanvasRenderingContext2D, c: Figure, p: Pose, now: number, drawFallback: (x: number, y: number) => void): void {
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
  const top = y;
  const frame = p.moving ? p.step % Math.max(1, frameCount(name)) : timedFrame(c.sid, name, now);
  const asleep = name === 'iso-person-sit-sleep-se';
  const hairFirst = name === 'iso-person-phone-se';
  if (hairFirst) drawHair(ctx, c, name, view, frame, x, top, flip, recolor);
  drawSprite(ctx, name, x, top, { frame, flip, recolor, recolorKey: c.sid });
  if (!hairFirst && !asleep) drawHair(ctx, c, name, view, frame, x, top, flip, recolor);
  if (asleep) return;
  const bob = FACE_BOB[name]?.[frame] ?? ISO_HAIR_OFFSET[name]?.[frame]?.[1] ?? 0;
  if (p.seated && p.arms === 'raise') drawRaisedHand(ctx, c, x, top, bob, flip);
  if (view !== 'se') return;
  drawFace(ctx, p, name, frame, x, top, flip);
  if (c.badge) drawBadge(ctx, c.badge, x, top, bob, flip);
}
