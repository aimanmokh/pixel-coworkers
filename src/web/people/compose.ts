import { TRANSPARENT, type Palette, type Sprite } from '../sprites/format';
import { PALETTE } from '../sprites/palette';
import { ANIMS as ART_ANIMS, HIDDEN_BY_HAIR } from '../sprites/people/anchors';
import { FEET, headAt, hipAt, neckAt, STRETCH_ROW, type Point } from './anchors';
import { TIGHTS, type Extra, type Look } from './look';
import { HAIR_FALLBACK, type LegFamily, type Naming } from './names';
import { postureOf, type Anim, type ResolvedBody } from './poses';

/**
 * Layer composer (docs/CHARACTERS.md section 2). Pure: builds colour grids from text sprites, so
 * it runs in tests and scripts as well as the browser (draw.ts turns grids into cached canvases).
 * Order: body -> skirt -> outfit -> lanyard / tie / pen -> [front, torso z] -> beard -> hair ->
 * glasses -> [raised hand] | face (live, drawn between the two grids) | headphones / cap / pencil
 * -> [front, face z]. The `-front` layer repeats the hand / prop pixels that must stay on top.
 * Then the tall row operation on both grids. Mirroring happens at draw time.
 */

export const FRAME_W = 24;
export const FRAME_H = 40;
export { FEET };

/** [y][x] colour, or null for transparent. */
export type Grid = (string | null)[][];
export type SpriteLookup = (name: string) => Sprite | undefined;
type Recolor = Readonly<Record<string, string>>;

export interface Composite {
  /** Layers 1-7 (plus the code-drawn raised hand). */
  readonly under: Grid;
  /** Layer 9: head accessories drawn over the face. Null when empty. */
  readonly over: Grid | null;
  /** Head-box top-left after the row operations, for the live face. */
  readonly head: Point;
}

export interface ComposeInput {
  readonly look: Look;
  readonly body: ResolvedBody;
  readonly frame: number;
  readonly naming: Naming;
  readonly sprites: SpriteLookup;
  /** Draw the code raised hand (needs-you) because the body has no raise-hand art. */
  readonly raiseHand?: boolean;
}

const LONG_SLEEVES: ReadonlySet<Look['outfit']> = new Set(['shirt', 'hoodie', 'blazer']);

export interface Recolors {
  readonly base: Recolor;
  readonly body: Recolor;
  readonly skirt: Recolor;
  readonly lanyard: Recolor;
}

const recolorCache = new Map<string, Recolors>();

/** Per-layer recolour maps for a look (section 4: an outfit is an overlay plus a body recolour). */
export function recolorsFor(look: Look): Recolors {
  const hit = recolorCache.get(look.key);
  if (hit) return hit;
  const [S, s] = look.skin;
  const [T, t] = look.top;
  const [J, j] = look.outer;
  const skirted = look.outfit === 'skirt' || look.outfit === 'dress';
  const [P, p] = skirted ? (look.legs === 'skin' ? look.skin : TIGHTS) : look.bottom;
  const base: Recolor = { S, s, H: look.hairColour[0], h: look.hairColour[1], T, t, P, p, B: look.shoe, J, j, A: look.accent, Y: S, Z: s };
  const sleeves: Recolor = LONG_SLEEVES.has(look.outfit) ? { Y: T, Z: t } : {};
  const blazer: Recolor = look.outfit === 'blazer' ? { T: J, t: j, Y: J, Z: j } : {};
  const skirtColour = look.outfit === 'dress' ? look.top : look.bottom;
  const made: Recolors = {
    base,
    body: { ...base, ...sleeves, ...blazer },
    skirt: { ...base, J: skirtColour[0], j: skirtColour[1] },
    lanyard: { ...base, A: look.strap },
  };
  if (recolorCache.size > 1000) recolorCache.clear();
  recolorCache.set(look.key, made);
  return made;
}

export const emptyGrid = (): Grid => Array.from({ length: FRAME_H }, () => new Array<string | null>(FRAME_W).fill(null));

const colourOf = (ch: string, recolor: Recolor, palette: Palette | undefined): string => recolor[ch] ?? palette?.[ch] ?? PALETTE[ch] ?? '#ff00ff';

/** Draw one sprite frame with its anchor at (ax, ay). Returns false if the sprite is missing. */
export function stamp(grid: Grid, sprite: Sprite | undefined, frame: number, ax: number, ay: number, recolor: Recolor): boolean {
  if (!sprite) return false;
  const rows = sprite.frames[frame % sprite.frames.length] ?? sprite.frames[0]!;
  const [sx, sy] = sprite.anchor;
  rows.forEach((row, y) => {
    const gy = ay - sy + y;
    const line = grid[gy];
    if (!line) return;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      const gx = ax - sx + x;
      if (ch === TRANSPARENT || gx < 0 || gx >= FRAME_W) continue;
      line[gx] = colourOf(ch, recolor, sprite.palette);
    }
  });
  return true;
}

/** A hand held high beside the head (needs you), keyed so the outfit recolour applies to the sleeve. */
function raisedHand(grid: Grid, head: Point, neck: Point, frame: number, recolor: Recolor): void {
  const top = Math.max(0, head[1] - 3 - (frame % 2));
  const put = (x: number, y: number, ch: string): void => {
    const line = grid[y];
    if (line && x >= 0 && x < FRAME_W) line[x] = colourOf(ch, recolor, undefined);
  };
  put(19, top, 'O');
  put(20, top, 'O');
  for (let y = top + 1; y <= neck[1] + 2; y++) {
    const hand = y <= top + 2;
    put(18, y, 'O');
    put(19, y, hand ? 'S' : 'Y');
    put(20, y, hand ? 's' : 'Z');
    put(21, y, 'O');
  }
}

/** Tall variant: the stretch row twice more, the two top rows dropped (legs 2 px longer). */
export function stretchTall(grid: Grid): Grid {
  const map = [...range(2, STRETCH_ROW + 1), STRETCH_ROW, STRETCH_ROW, ...range(STRETCH_ROW + 1, FRAME_H)];
  return map.map((src) => [...grid[src]!]);
}

const range = (a: number, b: number): number[] => Array.from({ length: b - a }, (_, i) => a + i);

function legsOf(anim: Anim): LegFamily {
  if (anim in ART_ANIMS) return ART_ANIMS[anim as keyof typeof ART_ANIMS].legs;
  return postureOf(anim) === 'upright' ? 'stand' : 'sit';
}

function frontZ(anim: Anim): 'torso' | 'face' {
  return anim in ART_ANIMS ? ART_ANIMS[anim as keyof typeof ART_ANIMS].frontZ : 'torso';
}

const TORSO_EXTRAS: readonly Extra[] = ['tie', 'pen', 'lanyard'];
const OVER_EXTRAS: readonly Extra[] = ['headphones', 'cap', 'pencil'];

export function compose(input: ComposeInput): Composite {
  const { look, body, frame, naming, sprites } = input;
  const view = body.view;
  const rc = recolorsFor(look);
  const head = headAt(body.name, body.anim, view, frame);
  const neck = neckAt(body.name, body.anim, view, frame);
  const posture = postureOf(body.anim);
  const has = new Set(look.extras);
  const under = emptyGrid();
  const hidden = (name: string): boolean => HIDDEN_BY_HAIR[name]?.includes(look.hair) ?? false;
  const atHead = (grid: Grid, name: string | null, recolor: Recolor = rc.base): boolean => name !== null && !hidden(name) && stamp(grid, sprites(name), 0, head[0], head[1], recolor);
  const atNeck = (name: string | null, recolor: Recolor = rc.base): boolean => name !== null && stamp(under, sprites(name), 0, neck[0], neck[1], recolor);

  stamp(under, sprites(body.name), frame, FEET[0], FEET[1], rc.body);
  if (look.outfit === 'skirt' || look.outfit === 'dress') {
    const skirt = naming.skirt(legsOf(body.anim), look.build, body.anim, view);
    const [hx, hy] = hipAt(body.name, frame);
    if (skirt) stamp(under, sprites(skirt), frame, hx, hy, rc.skirt);
  }
  atNeck(naming.outfit(look.outfit, view));
  for (const e of TORSO_EXTRAS) if (has.has(e)) atNeck(naming.extra(e, view), e === 'lanyard' ? rc.lanyard : rc.base);
  const front = naming.front(body.name);
  const frontSprite = front ? sprites(front) : undefined;
  const z = frontZ(body.anim);
  if (z === 'torso') stamp(under, frontSprite, frame, FEET[0], FEET[1], rc.body);
  if (has.has('beard')) atHead(under, naming.extra('beard', view));
  if (look.hair !== 'bald' && !atHead(under, naming.hair(look.hair, view))) {
    const alt = HAIR_FALLBACK[look.hair];
    if (alt) atHead(under, naming.hair(alt, view));
  }
  if (has.has('glasses')) atHead(under, naming.extra('glasses', view));
  if (input.raiseHand) raisedHand(under, head, neck, frame, rc.body);

  let over: Grid | null = emptyGrid();
  let drewOver = false;
  for (const e of OVER_EXTRAS) if (has.has(e)) drewOver = atHead(over, naming.extra(e, view)) || drewOver;
  if (z === 'face') drewOver = stamp(over, frontSprite, frame, FEET[0], FEET[1], rc.body) || drewOver;
  if (!drewOver) over = null;

  if (look.tall && posture === 'upright') {
    return { under: stretchTall(under), over: over && stretchTall(over), head: [head[0], head[1] - 2] };
  }
  return { under, over, head };
}
