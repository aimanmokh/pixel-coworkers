import { FLOORS } from '../core/building';
import { TILE } from '../core/office';
import type { ContextReading } from '../core/progress';
import { roomAt } from '../core/room-signs';
import { drawBeaconHand, drawBeaconRing, beaconBoxes } from './beacon';
import { drawFrame, drawIcon, drawLeader, measureBubble, paintBubble, unitOf, type Measured } from './bubble-draw';
import { layoutBubbles, type Box, type BubbleRequest } from './bubble-layout';
import type { Bubble, Character } from './character';
import { bubbleMode, drawCard, toScreen, type Anchor, type View } from './overlay';
import { drawPixelText } from './pixel-font';
import { drawTags, tagMode, type TagSpec } from './scene-tags';
import { STATUS_COLOURS, toneOf } from './status-tone';

/**
 * The screen layer over the scene, in one place (moved out of main.ts): code cards, the "needs
 * you" beacons, name tags, and the speech bubbles laid out so they never overlap or leave the
 * view: at most three at once, and one per room with a "+N" for the rest of that room. While
 * anyone waits for you the other bubbles dim.
 */

/** Just above the head: chibi people are 28 px tall with hair. */
const HEAD_LIFT = 30;
const BUBBLE_CAP = 3;
/** Ordinary bubbles per room: a boardroom of helpers shows one card and a count, not a stack. */
const PER_ROOM = 1;
/** A chibi head on screen, in world pixels: for keeping bubbles off other people's faces. */
const HEAD_W = 14;
const HEAD_H = 16;
const DIMMED = 0.45;

/** Who gets a spot first when bubbles compete for space. */
const PRIORITY: Readonly<Record<Bubble['kind'], number>> = { ask: 0, reply: 1, note: 2, speak: 3, thought: 4, think: 5, tag: 6, zzz: 7 };

export interface OverlayInput {
  readonly ctx: CanvasRenderingContext2D;
  readonly view: View;
  readonly now: number;
  readonly people: readonly Character[];
  readonly hovered: Character | null;
  readonly safe: boolean;
  readonly waiting: (c: Character) => boolean;
  readonly contextOf: (sid: string) => ContextReading | null;
  /** What you said last, shown over the boss desk. */
  readonly bossNote: { readonly at: Anchor; readonly bubble: Bubble } | null;
  /** "+N waiting outside" by the door. */
  readonly door: { readonly at: Anchor; readonly count: number } | null;
}

interface Speaker {
  readonly id: string;
  readonly at: Anchor;
  readonly bubble: Bubble;
  readonly focused: boolean;
  /** Frame colour of the compact chip: the speaker's shirt. */
  readonly colour: string;
}

/** The room someone stands in, for the per-room bubble cap. */
function roomOf(a: Anchor): string | undefined {
  const plan = FLOORS[0];
  return plan ? (roomAt(plan, Math.floor(a.x / TILE), Math.floor(a.y / TILE)) ?? undefined) : undefined;
}

const head = (v: View, a: Anchor): [number, number] => toScreen(v, a.x, a.y, HEAD_LIFT);
const feet = (v: View, a: Anchor): [number, number] => toScreen(v, a.x, a.y, -2);

function tagsFor(o: OverlayInput): TagSpec[] {
  return o.people
    .filter((c) => !c.isSubagent() || c === o.hovered || o.waiting(c))
    .map((c) => {
      const [x, y] = feet(o.view, c);
      const tone = toneOf({ waiting: o.waiting(c), act: c.act(), failStreak: c.failStreak() });
      return { x, y: y + 2 * o.view.dpr, name: c.firstName(), colour: c.palette.shirt, status: STATUS_COLOURS[tone], highlight: c === o.hovered, context: o.contextOf(c.sid)?.share ?? null };
    });
}

function speakers(o: OverlayInput): Speaker[] {
  const list: Speaker[] = o.people
    .map((c) => ({ id: c.sid, at: c as Anchor, bubble: c.bubble(o.now), focused: c === o.hovered, sub: c.isSubagent(), colour: c.palette.shirt }))
    .filter((s): s is typeof s & { bubble: Bubble } => s.bubble !== null && !(s.bubble.kind === 'tag' && s.sub && !s.focused));
  if (o.bossNote) list.push({ id: 'boss', at: o.bossNote.at, bubble: o.bossNote.bubble, focused: false, colour: INK });
  if (o.door) list.push({ id: 'door', at: o.door.at, bubble: { kind: 'tag', text: `+${o.door.count} waiting outside` }, focused: false, colour: INK });
  return list;
}

/** Where a bubble points: the head, or above the raised hand for someone waiting on you. */
function bubbleAnchor(v: View, s: Speaker): [number, number] {
  const [x, y] = head(v, s.at);
  return s.bubble.kind === 'ask' ? [x, y - beaconBoxes(v.dpr, x, y)[0]!.h - 2 * v.dpr] : [x, y];
}

/** Floating pixel Zs for someone asleep (not a bubble: they take no layout room). */
function drawZzz(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, dpr: number): void {
  const px = Math.max(1, Math.round(dpr));
  for (let i = 0; i < 3; i++) {
    const t = ((now / 1400 + i / 3) % 1 + 1) % 1;
    ctx.globalAlpha = 1 - t;
    drawPixelText(ctx, 'Z', x + (6 + t * 14) * dpr, y - (8 + t * 22) * dpr, px + (i === 2 ? px : 0), '#d8d2ff', '#1c1a26');
  }
  ctx.globalAlpha = 1;
}

const INK = '#1c1a26';

/**
 * A small pixel chip over someone whose bubble did not make the cut (point at them to read it):
 * framed in their shirt colour with a one-step tail, so it reads as theirs, not as stray UI.
 */
function drawDot(ctx: CanvasRenderingContext2D, x: number, y: number, s: Speaker, dpr: number): void {
  const u = unitOf(dpr) / 2 || 1;
  const px = Math.max(1, Math.round(dpr));
  const w = 7 * px + 6 * u;
  const h = 7 * px + 6 * u;
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h - 4 * u);
  const border = s.bubble.kind === 'ask' ? STATUS_COLOURS.needs : s.colour;
  drawFrame(ctx, left, top, w, h, u, border);
  ctx.fillStyle = border;
  ctx.fillRect(Math.round(x - u), top + h, 2 * u, 2 * u);
  drawIcon(ctx, s.bubble.kind, left + 3 * u, top + 3 * u, px);
}

/** "+N" pinned to the top-right corner of the bubble that speaks for its room. */
function drawMore(ctx: CanvasRenderingContext2D, n: number, at: Box, dpr: number): void {
  const u = unitOf(dpr) / 2 || 1;
  const px = Math.max(2, Math.round(1.5 * dpr));
  const text = `+${n}`;
  const w = (text.length * 6 - 1) * px + 6 * u;
  const h = 7 * px + 6 * u;
  const left = Math.round(at.x + at.w - w + 2 * u);
  const top = Math.round(at.y - h / 2);
  drawFrame(ctx, left, top, w, h, u, INK);
  drawPixelText(ctx, text, left + 3 * u, top + 3 * u, px, INK, null);
}

/** Every visible face, as boxes the bubbles would rather not cover. */
function headBoxes(o: OverlayInput): Box[] {
  const s = o.view.scale;
  return o.people.map((c) => {
    const [x, y] = head(o.view, c);
    return { x: Math.round(x - (HEAD_W * s) / 2), y: Math.round(y), w: Math.round(HEAD_W * s), h: Math.round(HEAD_H * s) };
  });
}

function drawBubbles(o: OverlayInput, avoid: readonly Box[]): void {
  const { ctx, view: v, now } = o;
  const compact = (s: Speaker): boolean => bubbleMode(v.scale / v.dpr, s.bubble.kind, s.focused) === 'dot';
  const all = speakers(o);
  const zzz = all.filter((s) => s.bubble.kind === 'zzz');
  zzz.forEach((s) => drawZzz(ctx, ...head(v, s.at), now, v.dpr));
  const measured = new Map<string, { s: Speaker; m: Measured }>();
  const dots: Speaker[] = [];
  for (const s of all) {
    if (s.bubble.kind === 'zzz') continue;
    if (compact(s)) dots.push(s);
    else {
      const m = measureBubble(ctx, s.bubble, now, o.safe, v.dpr);
      if (m) measured.set(s.id, { s, m });
    }
  }
  const requests: BubbleRequest[] = [...measured.values()].map(({ s, m }) => {
    const [ax, ay] = bubbleAnchor(v, s);
    const group = roomOf(s.at);
    return { id: s.id, anchorX: ax, anchorY: ay, w: m.w, h: m.h, priority: PRIORITY[s.bubble.kind] + (s.focused ? -0.5 : 0), required: s.bubble.kind === 'ask' || s.focused, ...(group ? { group } : {}) };
  });
  const { placed, collapsed } = layoutBubbles(requests, { width: v.width, height: v.height, margin: 4 * v.dpr }, {
    cap: BUBBLE_CAP,
    gap: 3 * v.dpr,
    tail: 4 * unitOf(v.dpr),
    obstacles: avoid,
    soft: headBoxes(o),
    perGroup: PER_ROOM,
  });
  const anyWaiting = all.some((s) => s.bubble.kind === 'ask');
  // A room that already has a bubble counts the rest of its talkers on it ("+N"); anyone else cut keeps a chip.
  const groupOf = new Map(requests.map((r) => [r.id, r.group]));
  const shownRooms = new Map(placed.map((p) => [groupOf.get(p.id), p] as const).filter(([g]) => g !== undefined));
  const roomCount = new Map<Box, number>();
  for (const id of collapsed) {
    const spokesman = shownRooms.get(groupOf.get(id));
    if (spokesman) roomCount.set(spokesman, (roomCount.get(spokesman) ?? 0) + 1);
    else dots.push(measured.get(id)!.s);
  }
  for (const s of dots) drawDot(ctx, ...head(v, s.at), s, v.dpr);
  const painted = placed.map((p) => {
    const { s, m } = measured.get(p.id)!;
    const [hx, hy] = bubbleAnchor(v, s);
    return { s, m, at: { x: p.x, y: p.y, headX: hx, headY: hy, lifted: p.lifted } };
  });
  const alphaOf = (s: Speaker): number => (anyWaiting && s.bubble.kind !== 'ask' ? DIMMED : 1);
  for (const { s, m, at } of painted) {
    ctx.globalAlpha = alphaOf(s);
    drawLeader(ctx, at, m);
  }
  for (const { s, m, at } of painted) {
    ctx.globalAlpha = alphaOf(s);
    paintBubble(ctx, m, at, now, v.dpr);
  }
  ctx.globalAlpha = 1;
  roomCount.forEach((n, at) => drawMore(ctx, n, at, v.dpr));
}

export function drawSceneOverlay(o: OverlayInput): void {
  const { ctx, view: v, now } = o;
  const cards: Box[] = o.people.flatMap((c) => {
    const card = c.card();
    return card ? [drawCard(ctx, v, c, card, now, o.safe)] : [];
  });
  const waiting = o.people.filter(o.waiting);
  waiting.forEach((c) => drawBeaconRing(ctx, ...feet(v, c), v.dpr, now));
  const hands = waiting.flatMap((c) => beaconBoxes(v.dpr, ...head(v, c)));
  const tags = drawTags(ctx, tagsFor(o), tagMode(v.scale / v.dpr), v.dpr, [...hands, ...cards], { width: v.width, height: v.height, margin: 4 * v.dpr });
  drawBubbles(o, [...hands, ...tags, ...cards]);
  waiting.forEach((c) => drawBeaconHand(ctx, ...head(v, c), v.dpr, now));
}

