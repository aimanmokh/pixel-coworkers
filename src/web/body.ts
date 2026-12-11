import { drawSprite, hasSprite, topRow, type Recolor } from './atlas';
import { frontFace, sideFace } from './face';
import { hashString, type Palette, type Pose } from './person';

/**
 * People drawn from the pixel-art sheet, recoloured per person, with a hair
 * style overlay and the code-drawn face on top (expressions stay live).
 */

const HAIR_STYLES = ['hair-short', 'hair-long', 'hair-bun', 'hair-curly'] as const;
const REFERENCE = 'person-idle-down';

function shade(hex: string, f = 0.78): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = (v: number): string => Math.round(v * f).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

export function personRecolor(c: Palette): Recolor {
  return { S: c.skin, s: shade(c.skin), H: c.hair, h: shade(c.hair), T: c.shirt, t: c.shirtDark, P: c.pants, p: shade(c.pants), B: c.shoe };
}

interface Choice {
  readonly name: string;
  readonly frame?: number;
  readonly flip: boolean;
  /** Which way the face points on this sprite. */
  readonly facing: 'front' | 'side' | 'back';
}

function choose(p: Pose): Choice {
  const side = p.dir === 'left' || p.dir === 'right';
  const flip = p.dir === 'left';
  const view = side ? 'side' : p.dir === 'up' ? 'up' : 'down';
  const facing = side ? 'side' : p.dir === 'up' ? 'back' : 'front';
  if (p.moving) {
    if ((p.arms === 'box' || p.arms === 'hold') && view !== 'up') return { name: `person-carry-${view}`, frame: p.step, flip, facing };
    return { name: `person-walk-${view}`, frame: p.step, flip, facing };
  }
  if (p.seated) {
    if (p.headDown) return { name: 'person-sleep-up', flip: false, facing: 'back' };
    if (p.dir === 'down') return { name: 'person-sit-idle-down', flip: false, facing: 'front' };
    return { name: 'person-sit-type-up', frame: p.arms === 'type' ? undefined : 0, flip: false, facing: 'back' };
  }
  switch (p.arms) {
    case 'raise':
      return { name: 'person-raise-hand-down', flip: false, facing: 'front' };
    case 'cheer':
      return p.lift > 0 || p.frame === 0 ? { name: 'person-cheer-down', flip: false, facing: 'front' } : { name: 'person-stretch-down', flip: false, facing: 'front' };
    case 'phone':
      return { name: 'person-phone-down', flip: false, facing: 'front' };
    case 'folder':
      return { name: 'person-read-folder-side', flip: p.dir === 'left', facing: 'side' };
    case 'chin':
    case 'facepalm':
      return { name: 'person-think-down', flip: false, facing: 'front' };
    case 'type':
      return { name: 'person-stand-type-side', flip: p.dir === 'left', facing: 'side' };
    case 'box':
    case 'hold':
      return view === 'up' ? { name: 'person-idle-up', flip, facing } : { name: `person-carry-${view}`, frame: 0, flip, facing };
    default:
      return { name: `person-idle-${view}`, flip, facing };
  }
}

export interface BodyOptions {
  readonly key: string;
  readonly t: number;
  readonly badge: string | null;
}

/** Draw a person at their feet (x, y). Returns false if the sheet is missing (caller falls back). */
export function drawBody(ctx: CanvasRenderingContext2D, x: number, y: number, p: Pose, c: Palette, o: BodyOptions): boolean {
  const choice = choose(p);
  if (!hasSprite(choice.name)) return false;
  const recolor = personRecolor(c);
  const rx = Math.round(x);
  const ry = Math.round(y) - (p.moving ? 0 : p.lift);
  ctx.fillStyle = 'rgba(20,14,30,0.28)';
  ctx.fillRect(rx - 5, Math.round(y) - 1, 10, 2);
  drawSprite(ctx, choice.name, rx, ry, { frame: choice.frame, t: o.t, flip: choice.flip, recolor, recolorKey: o.key });
  const dy = topRow(choice.name, choice.frame ?? 0) - topRow(REFERENCE);
  const style = HAIR_STYLES[hashString(`${o.key}:hair`) % HAIR_STYLES.length]!;
  if (style !== 'hair-short' && choice.name !== 'person-sleep-up') {
    const hairFrame = choice.facing === 'front' ? 0 : choice.facing === 'back' ? 1 : 2;
    drawSprite(ctx, style, rx, ry + dy, { frame: hairFrame, flip: choice.flip, recolor, recolorKey: o.key });
  }
  drawFace(ctx, rx, ry + dy, p, choice);
  if (o.badge && choice.facing === 'front') {
    ctx.fillStyle = o.badge;
    ctx.fillRect(rx - 1, ry + dy - 12, 1, 3);
    ctx.fillRect(rx + 1, ry + dy - 12, 1, 3);
    ctx.fillRect(rx - 1, ry + dy - 10, 3, 2);
  }
  if (p.seated && p.dir === 'up') drawSprite(ctx, 'office-chair-back', rx, Math.round(y) + 3);
  return true;
}

function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, p: Pose, choice: Choice): void {
  if (choice.facing === 'back' || p.headDown) return;
  const face = p.face ?? 'neutral';
  const parts = choice.facing === 'front' ? frontFace(face, p.blink, 0) : sideFace(face, p.blink, 0);
  for (const [fx, fy, w, h, color] of parts) {
    const px = choice.flip ? -fx - w : fx;
    ctx.fillStyle = color;
    ctx.fillRect(x + px, y + fy - 1, w, h);
  }
}
