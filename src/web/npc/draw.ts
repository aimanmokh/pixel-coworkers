import { blinking } from '../../core/mood';
import { TILE } from '../../core/office';
import { drawSprite, type Recolor } from '../atlas';
import { groundPoint, type Item } from '../iso-proj';
import { drawFeetShadow } from '../iso-shadows';
import { hash } from '../people/look';
import { drawLayered } from '../people/draw';
import type { Activity } from '../people/poses';
import type { Arms, Pose } from '../person';
import { SHELTER, streetDepth } from '../street-layout';
import type { Civilian } from './civilian';
import { civilianLook } from './look';
import type { Facing, Icon } from './types';

/**
 * Civilians as sortable street items: the person (chibi composer, muted look), what they carry,
 * an umbrella in the rain, a dog on a lead or a pram ahead of them, and a tiny icon now and then.
 * Never a name tag and never text.
 */

const WALK_PX_PER_FRAME = 6;
const JOG_PX_PER_FRAME = 9;
/** The hand, from the feet, in screen pixels (mirrored for left and down). */
const HAND: readonly [number, number] = [5, -9];
const ICONS: readonly Icon[] = ['dots', 'heart', 'note', 'bang', 'smile'];

const UMBRELLA: Readonly<Record<string, Recolor>> = {
  navy: { E: '#5d6a8c', F: '#3b4566', D: '#8390b0' },
  wine: { E: '#a8505e', F: '#7a3442', D: '#c8707e' },
  olive: { E: '#8a9452', F: '#5f6835', D: '#aab472' },
  teal: { E: '#4f9a8e', F: '#2f6f66', D: '#7cc0b2' },
  mustard: { E: '#cfa64e', F: '#9e7a2f', D: '#e6c87e' },
  plum: { E: '#8a6aa8', F: '#5e4682', D: '#aa8ac8' },
};
const PACKS: readonly Recolor[] = [UMBRELLA.navy!, UMBRELLA.wine!, UMBRELLA.olive!, UMBRELLA.teal!, { E: '#6f7b89', F: '#444d59', D: '#a3aebb' }];
const PRAMS: readonly Recolor[] = [{}, { A: '#aa8ac8', B: '#8a6aa8', C: '#5e4682' }, { A: '#8390b0', B: '#5d6a8c', C: '#3b4566' }];
const COATS: readonly Recolor[] = [{}, { n: '#efe6d6', p: '#bfb09a', v: '#5ea8f0' }, { n: '#4a4450', p: '#2e2a33', v: '#d8693c' }, { n: '#8c5638', p: '#5e3824' }, { n: '#a3aebb', p: '#6f7b89', v: '#c45a86' }];

const flipped = (dir: Facing): boolean => dir === 'left' || dir === 'down';
const backView = (dir: Facing): boolean => dir === 'left' || dir === 'up';
const pickOf = <T>(p: Civilian, salt: string, list: readonly T[]): T => list[hash(`${p.id}:${salt}`) % list.length]!;

function armsOf(p: Civilian): Arms {
  if (p.prop === 'parcel') return 'box';
  switch (p.stop?.kind) {
    case 'phone':
      return 'phone';
    case 'lamp':
      return hash(p.id) % 2 ? 'phone' : 'hold';
    case 'check':
    case 'photo':
      return 'hold';
    case 'bin':
      return 'reach';
    default:
      return p.mode === 'wait-bus' && !p.seated && Math.floor(p.t / 7000) % 3 === 1 ? 'hold' : 'down';
  }
}

function activityOf(p: Civilian): Activity | null {
  if (p.stop?.kind === 'chat') return 'chat';
  if (p.stop?.kind === 'wave') return 'wave';
  return null;
}

function poseOf(p: Civilian, now: number): Pose {
  const moving = p.moving;
  const stride = p.bob ? JOG_PX_PER_FRAME : WALK_PX_PER_FRAME;
  const step = Math.floor((p.walked * TILE) / stride);
  const face = p.stop?.kind === 'greet-dog' || p.stop?.kind === 'chat' ? 'happy' : p.stop?.kind === 'look-up' ? 'surprised' : 'neutral';
  return {
    dir: p.facing(),
    step,
    seated: p.seated,
    arms: armsOf(p),
    frame: 0,
    headDown: false,
    lift: p.bob && moving && step % 4 < 2 ? 2 : 0,
    blink: blinking(p.id, now),
    face,
    moving,
  };
}

function drawCarried(ctx: CanvasRenderingContext2D, p: Civilian, pose: Pose, x: number, y: number): void {
  const flip = flipped(pose.dir);
  const hx = x + (flip ? -HAND[0] : HAND[0]);
  const hy = y + HAND[1];
  if (p.prop === 'backpack') {
    const name = backView(pose.dir) ? 'npc-backpack' : 'npc-backpack-straps';
    drawSprite(ctx, name, x, y - (pose.seated ? 13 : 16), { recolor: pickOf(p, 'pack', PACKS), recolorKey: `pack-${hash(p.id) % PACKS.length}` });
  }
  if (p.prop === 'briefcase' || p.prop === 'tote') {
    const name = `npc-${p.prop}`;
    if (pose.seated) drawSprite(ctx, name, x + (flip ? -9 : 9), y - 6);
    else drawSprite(ctx, name, hx, hy + (pose.moving && pose.step % 4 < 2 ? 1 : 0));
  }
  if (p.prop === 'cup' && pose.arms === 'down') drawSprite(ctx, 'npc-cup', hx, hy);
  if (pose.arms === 'hold' && !backView(pose.dir) && p.stop?.kind !== 'photo') drawSprite(ctx, 'npc-phone', x + (flip ? -2 : -3), y - 14);
}

/** The umbrella goes behind the person: the shaft passes behind the head, the canopy clears it. */
function drawUmbrella(ctx: CanvasRenderingContext2D, p: Civilian, pose: Pose, x: number, y: number): void {
  if (!p.umbrella || pose.seated || p.mode === 'huddle') return;
  const flip = flipped(pose.dir);
  drawSprite(ctx, 'npc-umbrella', x + (flip ? -HAND[0] : HAND[0]), y + HAND[1], { flip, recolor: UMBRELLA[p.umbrella], recolorKey: `umb-${p.umbrella}` });
}

function drawOverhead(ctx: CanvasRenderingContext2D, p: Civilian, pose: Pose, x: number, y: number): void {
  if (p.stop?.kind === 'photo' && p.t % 1700 < 130) drawSprite(ctx, 'npc-flash', x + 4, y - 24);
  if (p.icon && p.stop?.kind !== 'greet-dog') drawSprite(ctx, 'npc-icon', x + 5, y - (pose.seated ? 27 : 31) - (p.umbrella ? 4 : 0), { frame: ICONS.indexOf(p.icon.kind) });
}

/** Under the shelter roof (on the bench, sheltering from rain): drawn after the shelter, in front of its back panel and bench. */
const SHELTER_DEPTH = streetDepth(SHELTER.x, SHELTER.y, SHELTER.w, SHELTER.h);
const underShelter = (p: Civilian): boolean => p.x > SHELTER.x && p.x < SHELTER.x + SHELTER.w && p.y < SHELTER.y + SHELTER.h;

function personItem(p: Civilian, now: number): Item {
  return {
    depth: underShelter(p) ? SHELTER_DEPTH + 0.5 + p.x * 0.01 : streetDepth(p.x - 0.3, p.y - 0.3, 0.6, 0.6),
    draw: (ctx) => {
      const [x, y] = groundPoint(p.x, p.y);
      const pose = poseOf(p, now);
      const fig = { sid: p.id, look: civilianLook(p.id, p.archetype, p.bundled), activity: () => activityOf(p) };
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (!pose.seated) drawFeetShadow(ctx, x, y);
      drawUmbrella(ctx, p, pose, x, y);
      drawLayered(ctx, fig, pose, now, x, y);
      drawCarried(ctx, p, pose, x, y);
      drawOverhead(ctx, p, pose, x, y);
      ctx.restore();
    },
  };
}

/** Unit step across the ground for a facing. */
const AHEAD: Readonly<Record<Facing, readonly [number, number]>> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
/** Faces right on screen when going +x or -y (screen right-down, right-up). */
const facesRight = (dir: Facing): boolean => dir === 'right' || dir === 'up';

/** A small pixel line (the dog's lead). */
function lead(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  ctx.fillStyle = '#5a4a63';
  for (let i = 0; i <= n; i++) {
    const sag = Math.sin((i / n) * Math.PI) * 2;
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n + sag), 1, 1);
  }
}

function dogItem(p: Civilian, now: number): Item {
  const pose = poseOf(p, now);
  const greeting = p.stop?.kind === 'greet-dog';
  const dir: Facing = greeting ? 'up' : pose.dir;
  const [ax, ay] = AHEAD[dir];
  const dx = p.x + ax * 0.75 + (ay !== 0 ? 0.35 : 0);
  const dy = p.y + ay * 0.75 + (ax !== 0 ? 0.2 : 0);
  return {
    depth: streetDepth(dx - 0.25, dy - 0.2, 0.5, 0.4),
    draw: (ctx) => {
      const [x, y] = groundPoint(dx, dy);
      const [px, py] = groundPoint(p.x, p.y);
      const right = facesRight(dir);
      const coat = pickOf(p, 'coat', COATS);
      ctx.save();
      ctx.globalAlpha = p.alpha;
      drawFeetShadow(ctx, x, y, 10);
      const sitting = greeting || (!pose.moving && p.mode !== 'walk');
      const name = sitting ? 'npc-dog-sit' : 'npc-dog-walk';
      drawSprite(ctx, name, x, y, { flip: !right, recolor: coat, recolorKey: `dog-${hash(`${p.id}:coat`) % COATS.length}`, ...(pose.moving ? { frame: Math.floor(pose.step / 2) } : { t: now }) });
      const flip = flipped(pose.dir);
      lead(ctx, px + (flip ? -HAND[0] : HAND[0]), py + HAND[1] + 1, x + (right ? 3 : -3), y - 5);
      if (greeting) drawSprite(ctx, 'npc-icon', x + 2, y - 11, { frame: ICONS.indexOf('heart') });
      ctx.restore();
    },
  };
}

/**
 * Where the pram stands, as a screen offset from the parent's feet: pushed ahead, its handle at
 * their hand when it faces the viewer; ahead and partly behind them when they walk away.
 */
const PRAM_AT: Readonly<Record<Facing, readonly [number, number]>> = { right: [12, 2], down: [-12, 2], left: [-13, -6], up: [13, -6] };

/** Screen offset back to ground tiles (inverse of the 2:1 projection). */
const groundOffset = ([sx, sy]: readonly [number, number]): [number, number] => [(sx / 16 + sy / 8) / 2, (sy / 8 - sx / 16) / 2];

function strollerItem(p: Civilian, now: number): Item {
  const pose = poseOf(p, now);
  const at = PRAM_AT[pose.dir];
  const [dx, dy] = groundOffset(at);
  return {
    depth: streetDepth(p.x + dx - 0.3, p.y + dy - 0.2, 0.6, 0.4),
    draw: (ctx) => {
      const [px, py] = groundPoint(p.x, p.y);
      const [x, y] = [px + at[0], py + at[1]];
      ctx.save();
      ctx.globalAlpha = p.alpha;
      drawFeetShadow(ctx, x, y, 14);
      drawSprite(ctx, 'npc-stroller', x, y, { flip: flipped(pose.dir), recolor: pickOf(p, 'pram', PRAMS), recolorKey: `pram-${hash(`${p.id}:pram`) % PRAMS.length}` });
      ctx.restore();
    },
  };
}

/** The shelter roof's outline in its sprite (iso-bus-stop, anchor 24,39): everything above the front lip. */
const ROOF: readonly (readonly [number, number])[] = [[0, -1], [73, -1], [73, 26], [47, 39], [0, 16]];
const SHELTER_ANCHOR: readonly [number, number] = [24, 39];

/** People under the shelter sit beneath its roof: the roof is drawn again over them. */
function roofItem(): Item {
  return {
    depth: SHELTER_DEPTH + 0.9,
    draw: (ctx) => {
      const [gx, gy] = groundPoint(SHELTER.x, SHELTER.y);
      const [left, top] = [Math.round(gx) - SHELTER_ANCHOR[0], Math.round(gy) - SHELTER_ANCHOR[1]];
      ctx.save();
      ctx.beginPath();
      ROOF.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(left + x, top + y) : ctx.lineTo(left + x, top + y)));
      ctx.closePath();
      ctx.clip();
      drawSprite(ctx, 'iso-bus-stop', gx, gy, { frame: 0 });
      ctx.restore();
    },
  };
}

/** Sortable items for every civilian on the street. */
export function civilianItems(people: readonly Civilian[], now: number): Item[] {
  const items: Item[] = [];
  for (const p of people) {
    if (p.alpha <= 0) continue;
    items.push(personItem(p, now));
    if (p.prop === 'dog') items.push(dogItem(p, now));
    if (p.prop === 'stroller') items.push(strollerItem(p, now));
  }
  if (people.some((p) => p.alpha > 0 && underShelter(p))) items.push(roofItem());
  return items;
}
