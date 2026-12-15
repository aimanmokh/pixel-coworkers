import { FLOORS } from '../core/building';
import { TILE } from '../core/office';
import type { ContextReading } from '../core/progress';
import { roomAt } from '../core/room-signs';
import { drawBeaconHand, drawBeaconRing, beaconBoxes } from './beacon';
import { drawFrame, drawIcon, drawLeader, measureBubble, paintBubble, rowsFitting, unitOf, windowed, type Measured, type PaintAt } from './bubble-draw';
import type { Box, BubbleRequest } from './bubble-layout';
import { BubbleLayoutCache } from './bubble-reuse';
import { windowRows } from './bubble-text';
import { bubbleShape, layoutRules, type LayoutRules } from './chat-bubbles';
import { sceneSettings } from './scene-clock';
import type { Bubble, Character } from './character';
import { COMPACT_BELOW, deskAnchor, drawCard, toScreen, type Anchor, type View } from './overlay';
import { chipBox, coveredBelow, placeStamp, withChipRoom } from './overlay-place';
import { buildingTest, pageControls } from './overlay-chrome';
import { drawTermCard } from './term-card';
import { linked, tells, waited } from './tell-hub';
import { clock, STAMP_MS } from './tells';
import { drawPixelText } from './pixel-font';
import { drawTags, tagMode, type TagSpec } from './scene-tags';
import { STATUS_COLOURS, toneOf, type Tone } from './status-tone';
import { displaySwatch } from './swatch';
import { drawsAnime, figureHeadLift } from './people/pack-draw';
import { drawFollowMarker } from './follow-marker';
import { drawBossPrompt } from './boss-prompt';
import { drawSprite } from './atlas';
import { heartMarks, type PetDog } from './dog-hearts';
import type { BossView } from './boss-session';
import { timed } from './frame-probe';

/**
 * The screen layer over the scene, in one place (moved out of main.ts): code cards, the "needs
 * you" beacons, name tags, and the speech bubbles laid out so they never overlap or leave the
 * view, as the "Chat bubbles" setting asks (chat-bubbles.ts): everyone in full (Always), or at most
 * three at once and one per room with a "+N" (Auto). While anyone waits for you the other bubbles dim.
 */

/** Just above the head: chibi people are 28 px tall with hair. */
const HEAD_LIFT = 30;
/** A bubble with no room for all its text may take at most this share of the view's height before it scrolls. */
const TALL_SHARE = 0.55;
/** Last frame's bubble spots, moved with the speakers until something changes (bubble-reuse.ts). */
const bubbleLayout = new BubbleLayoutCache();
/** A chibi head on screen, in world pixels: for keeping bubbles off other people's faces. */
const HEAD_W = 14;
const HEAD_H = 16;
/** Kept waiting this long, the raised hand hops faster (UI-F03). */
const URGENT_MS = 120_000;
/** Failures in a row before the desk monitor shows red (UI-F10). */
const MONITOR_FAILS = 2;
/** Bubbles, stamps and the terminal pop-up keep this far (CSS px) from the edge of the view (PPL-05). */
const EDGE = 12;
/** The farthest (CSS px) a bubble may sit from its speaker's head before it shrinks to a chip (bubble-layout.ts reach). */
const BUBBLE_REACH = 72;
/** Height of a desk monitor's top over the floor, in scene px: diff stamps start above it (ENG-15). */
const MONITOR_TOP = 28;
/** How far a diff stamp rises as it fades (CSS px). */
const STAMP_RISE = 12;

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
  /** Whoever the camera follows (a click or N): a ring and a marker over their head. */
  readonly followed: string | null;
  /** The walking boss, for the "E: …" prompt drawn at screen size (boss-prompt.ts). */
  readonly boss?: BossView | null;
  /** The office dog: hearts rise over it on this layer after a pet, above any desk or sign. */
  readonly dog?: PetDog;
}

interface Speaker {
  readonly id: string;
  readonly at: Anchor;
  readonly bubble: Bubble;
  readonly focused: boolean;
  readonly followed: boolean;
  /** A session lead, or you: not a helper. */
  readonly lead: boolean;
  readonly waiting: boolean;
  /** Frame colour of the compact chip: the speaker's shirt. */
  readonly colour: string;
}

/** A "needs you" bubble carries how long you have kept them waiting (UI-F03). */
function withWaitClock(c: Character, b: Bubble | null, o: OverlayInput): Bubble | null {
  const ms = waited(c.sid, o.waiting(c), o.now);
  if (!b || b.kind !== 'ask' || ms === null || o.safe) return b;
  return { ...b, title: `WAITING ${clock(ms)}` };
}

/** The room someone stands in, for the per-room bubble cap. */
function roomOf(a: Anchor): string | undefined {
  const plan = FLOORS[0];
  return plan ? (roomAt(plan, Math.floor(a.x / TILE), Math.floor(a.y / TILE)) ?? undefined) : undefined;
}

const head = (v: View, a: Anchor): [number, number] => toScreen(v, a.x, a.y, figureHeadLift(HEAD_LIFT));
const feet = (v: View, a: Anchor): [number, number] => toScreen(v, a.x, a.y, -2);

function tagsFor(o: OverlayInput): TagSpec[] {
  return o.people
    .filter((c) => !c.isSubagent() || c === o.hovered || o.waiting(c))
    .map((c) => {
      const [x, y] = feet(o.view, c);
      const tone = toneOf({ waiting: o.waiting(c), act: c.act(), failStreak: c.failStreak() });
      const stuck = tells.stuck(c.sid, o.now) !== null;
      const [, headY] = head(o.view, c);
      const covered = coveredBelow(FLOORS[0]?.furniture ?? [], c.x / TILE, (c.y - 6) / TILE);
      return { x, y: y + 2 * o.view.dpr, headY, covered, name: c.firstName(), colour: displaySwatch(c.palette.shirt), status: STATUS_COLOURS[tone], highlight: c === o.hovered || c.sid === linked() || c.sid === o.followed, context: o.contextOf(c.sid)?.share ?? null, stuck };
    });
}

function speakers(o: OverlayInput): Speaker[] {
  const list: Speaker[] = o.people
    .map((c) => {
      const focused = c === o.hovered;
      return { id: c.sid, at: c as Anchor, bubble: withWaitClock(c, c.bubble(o.now), o), focused, followed: c.sid === o.followed, lead: !c.isSubagent(), waiting: o.waiting(c), colour: displaySwatch(c.palette.shirt) };
    })
    .filter((s): s is typeof s & { bubble: Bubble } => s.bubble !== null && !(s.bubble.kind === 'tag' && !s.lead && !s.focused && !s.followed));
  const you = { focused: false, followed: false, lead: true, waiting: false, colour: INK };
  if (o.bossNote) list.push({ ...you, id: 'boss', at: o.bossNote.at, bubble: o.bossNote.bubble });
  if (o.door) list.push({ ...you, id: 'door', at: o.door.at, bubble: { kind: 'tag', text: `+${o.door.count} waiting outside` } });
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
/** Removed lines are normal work, not a failure: lilac, never red. */
const REMOVED = '#c9a8f0';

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

/** Size of the "+N" chip, and how far it reaches past the bubble's right edge. */
function moreSize(n: number, dpr: number): { w: number; h: number; overhang: number } {
  const u = unitOf(dpr) / 2 || 1;
  const px = Math.max(2, Math.round(1.5 * dpr));
  return { w: (`+${n}`.length * 6 - 1) * px + 6 * u, h: 7 * px + 6 * u, overhang: 2 * u };
}

/** "+N" sitting on the top-right corner of the bubble that speaks for its room, clear of its text (inside its layout box, PPL-05). */
function drawMore(ctx: CanvasRenderingContext2D, n: number, at: Box, dpr: number): void {
  const u = unitOf(dpr) / 2 || 1;
  const px = Math.max(2, Math.round(1.5 * dpr));
  const text = `+${n}`;
  const size = moreSize(n, dpr);
  const chip = chipBox(at, size, size.overhang, u);
  const left = Math.round(chip.x);
  const top = Math.round(chip.y);
  const { w, h } = chip;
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

/** Rooms with more talkers than they may show: their spokesman's box makes room for the "+N" chip. */
function crowdedRooms(requests: readonly BubbleRequest[], perRoom: number | undefined): Map<string, number> {
  if (perRoom === undefined) return new Map();
  const count = new Map<string, number>();
  for (const r of requests) if (r.group !== undefined) count.set(r.group, (count.get(r.group) ?? 0) + 1);
  return new Map([...count].filter(([, n]) => n > perRoom).map(([g, n]) => [g, n - perRoom]));
}

type Talk = { s: Speaker; m: Measured; windows: number[] };

/** One layout request per measured bubble, with its scrolling fallback sizes and room for a "+N" chip. */
function bubbleRequests(o: OverlayInput, measured: ReadonlyMap<string, Talk>, rules: LayoutRules): { requests: BubbleRequest[]; tops: Map<string, number> } {
  const v = o.view;
  const base: BubbleRequest[] = [...measured.values()].map(({ s, m, windows }) => {
    const [ax, ay] = bubbleAnchor(v, s);
    const group = roomOf(s.at);
    const fallbacks = windows.map((rows) => windowed(m, rows, v.dpr));
    const required = s.bubble.kind === 'ask' || s.focused || s.followed;
    const priority = PRIORITY[s.bubble.kind] + (s.followed ? -1 : s.focused ? -0.5 : 0);
    return { id: s.id, anchorX: ax, anchorY: ay, w: m.w, h: m.h, priority, required, since: s.bubble.since ?? 0, fallbacks, ...(group ? { group } : {}) };
  });
  const crowded = crowdedRooms(base, rules.perGroup);
  const tops = new Map<string, number>();
  const requests = base.map((r) => {
    const extra = r.group === undefined ? undefined : crowded.get(r.group);
    const more = extra === undefined ? null : moreSize(extra, v.dpr);
    const border = unitOf(v.dpr) / 2 || 1;
    const room = withChipRoom(r, more, more?.overhang ?? 0, border);
    tops.set(r.id, room.top);
    const fallbacks = (r.fallbacks ?? []).map((f) => withChipRoom(f, more, more?.overhang ?? 0, border));
    return { ...r, w: room.w, h: room.h, fallbacks };
  });
  return { requests, tops };
}

function measureAll(o: OverlayInput, all: readonly Speaker[], rules: LayoutRules): { measured: Map<string, Talk>; dots: Speaker[] } {
  const { ctx, view: v, now } = o;
  const mode = sceneSettings().bubbles;
  const measured = new Map<string, Talk>();
  const dots: Speaker[] = [];
  for (const s of all) {
    if (s.bubble.kind === 'zzz') continue;
    if (bubbleShape(mode, v.scale / v.dpr, { kind: s.bubble.kind, focused: s.focused, followed: s.followed, lead: s.lead, waiting: s.waiting }) === 'dot') dots.push(s);
    else {
      const m = measureBubble(ctx, s.bubble, now, o.safe, v.dpr);
      const windows = m && rules.compact && m.kind !== 'think' ? windowRows(m.lines.length, rowsFitting(m, v.height * TALL_SHARE)) : [];
      if (m) measured.set(s.id, { s, m, windows });
    }
  }
  return { measured, dots };
}

/** Lay out and paint the bubbles; returns the boxes they took (with their "+N" chips). */
function drawBubbles(o: OverlayInput, avoid: readonly Box[]): Box[] {
  const { ctx, view: v, now } = o;
  const all = speakers(o);
  // The anime people carry their own Z beside the head.
  if (!drawsAnime()) all.filter((s) => s.bubble.kind === 'zzz').forEach((s) => drawZzz(ctx, ...head(v, s.at), now, v.dpr));
  const rules = layoutRules(sceneSettings().bubbles);
  const { measured, dots } = measureAll(o, all, rules);
  const { requests, tops } = bubbleRequests(o, measured, rules);
  const { placed, collapsed } = bubbleLayout.layout(requests, { width: v.width, height: v.height, margin: EDGE * v.dpr }, {
    cap: rules.cap,
    gap: 3 * v.dpr,
    tail: 4 * unitOf(v.dpr),
    obstacles: avoid,
    soft: headBoxes(o),
    wide: rules.wide,
    reach: BUBBLE_REACH * v.dpr,
    ...(rules.perGroup === undefined ? {} : { perGroup: rules.perGroup }),
  }, now);
  // A room that already has a bubble counts the rest of its talkers on it ("+N"); anyone else cut keeps a chip.
  const groupOf = new Map(requests.map((r) => [r.id, r.group]));
  const painted = placed.map((p) => {
    const { s, m: full, windows } = measured.get(p.id)!;
    const m = p.variant > 0 ? windowed(full, windows[p.variant - 1]!, v.dpr) : full;
    const [hx, hy] = bubbleAnchor(v, s);
    return { id: p.id, s, m, at: { x: p.x, y: p.y + (tops.get(p.id) ?? 0), headX: hx, headY: hy, lifted: p.lifted } };
  });
  const shownRooms = new Map(painted.map((p) => [groupOf.get(p.id), p] as const).filter(([g]) => g !== undefined));
  const roomCount = new Map<(typeof painted)[number], number>();
  for (const id of collapsed) {
    const spokesman = shownRooms.get(groupOf.get(id));
    if (spokesman) roomCount.set(spokesman, (roomCount.get(spokesman) ?? 0) + 1);
    else dots.push(measured.get(id)!.s);
  }
  for (const s of dots) drawDot(ctx, ...head(v, s.at), s, v.dpr);
  paintAll(ctx, painted, all.some((s) => s.bubble.kind === 'ask') ? rules.dimmed : 1, now, v.dpr);
  roomCount.forEach((n, p) => drawMore(ctx, n, { x: p.at.x, y: p.at.y, w: p.m.w, h: p.m.h }, v.dpr));
  return placed;
}

/** Leaders first, then bubbles; all but "needs you" at `dim` opacity (1 when nobody waits). */
function paintAll(ctx: CanvasRenderingContext2D, painted: readonly { s: Speaker; m: Measured; at: PaintAt }[], dim: number, now: number, dpr: number): void {
  const alphaOf = (s: Speaker): number => (s.bubble.kind === 'ask' ? 1 : dim);
  for (const { s, m, at } of painted) {
    ctx.globalAlpha = alphaOf(s);
    drawLeader(ctx, at, m);
  }
  for (const { s, m, at } of painted) {
    ctx.globalAlpha = alphaOf(s);
    paintBubble(ctx, m, at, now, dpr);
  }
  ctx.globalAlpha = 1;
}

/** The floor glow under a lead when people are small on screen (UI-F09); none when idle. */
export function statusGlow(c: Character, status: { readonly tone: Tone }, v: View): string | null {
  if (c.isSubagent() || tagMode(v.scale / v.dpr) !== 'dot' || status.tone === 'idle') return null;
  return STATUS_COLOURS[status.tone];
}

/** Where a diff stamp starts: over the desk's monitors (ENG-15), or over the head without a desk. */
function stampAnchor(v: View, c: Character): { at: [number, number]; monitor: Box | null } {
  const desk = deskAnchor(v, c);
  if (!desk) return { at: head(v, c), monitor: null };
  const lift = Math.round((MONITOR_TOP - 12) * v.scale);
  const w = Math.round(20 * v.scale);
  return { at: [desk[0], desk[1] - lift], monitor: { x: Math.round(desk[0] - w / 2), y: Math.round(desk[1] - lift), w, h: lift } };
}

/** "+12 −3" rising from someone's desk (or head) when their edit lands (UI-F05), in a spot of its own (PPL-07). */
function drawStamps(o: OverlayInput, taken: readonly Box[]): void {
  const { ctx, view: v, now } = o;
  const px = Math.max(1, Math.round(1.5 * v.dpr));
  const used: Box[] = [...taken, ...headBoxes(o)];
  const viewBox = { width: v.width, height: v.height, margin: EDGE * v.dpr };
  const rise = Math.round(STAMP_RISE * v.dpr);
  for (const s of tells.stamps(now)) {
    const c = o.people.find((p) => p.sid === s.sid);
    if (!c) continue;
    const [add, del] = s.text.split(' ');
    const size = { w: ((add!.length + 1 + del!.length) * 6 + 1) * px, h: 9 * px };
    const { at, monitor } = stampAnchor(v, c);
    const box = placeStamp(at, size, rise, used, monitor ? [monitor] : [], viewBox);
    if (!box) continue;
    used.push(box);
    const t = (now - s.born) / STAMP_MS;
    const top = Math.round(box.y + rise * (1 - t)) + px;
    ctx.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;
    drawPixelText(ctx, add!, box.x + px, top, px, '#7ee2a0', INK);
    drawPixelText(ctx, del!.replace('−', '-'), box.x + px + (add!.length + 1) * 6 * px, top, px, REMOVED, INK);
  }
  ctx.globalAlpha = 1;
}

/** A blinking red monitor over the desk of someone whose last commands keep failing (UI-F10). */
function drawFailingMonitors(o: OverlayInput, cards: readonly Box[]): void {
  const { ctx, view: v, now } = o;
  if (Math.floor(now / 500) % 2 === 1) return;
  const px = Math.max(1, Math.round(1.5 * v.dpr));
  for (const c of o.people) {
    if (c.failStreak() < MONITOR_FAILS) continue;
    const at = deskAnchor(v, c);
    if (!at) continue;
    const w = 11 * px;
    const h = 9 * px;
    const left = Math.round(at[0] - w / 2);
    const top = Math.round(at[1] - h - 4 * v.dpr);
    if (cards.some((b) => left < b.x + b.w && b.x < left + w && top < b.y + b.h && b.y < top + h)) continue;
    ctx.fillStyle = INK;
    ctx.fillRect(left - px, top - px, w + 2 * px, h + 3 * px);
    ctx.fillStyle = STATUS_COLOURS.error;
    ctx.fillRect(left, top, w, h - 2 * px);
    ctx.fillRect(left + 4 * px, top + h - 2 * px, 3 * px, 2 * px);
    ctx.fillStyle = '#ffe3e3';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(left + (3 + i) * px, top + (1 + i) * px, px, px);
      ctx.fillRect(left + (7 - i) * px, top + (1 + i) * px, px, px);
    }
  }
}

/** A ring in their shirt colour under whoever the pointed-at log row belongs to (UI-F02). */
function drawLinked(o: OverlayInput): void {
  const sid = linked();
  const c = sid ? o.people.find((p) => p.sid === sid) : undefined;
  if (c) drawBeaconRing(o.ctx, ...feet(o.view, c), o.view.dpr, o.now, displaySwatch(c.palette.shirt));
}

/** The followed person: a ring in their shirt colour, and a chevron over the head (unless their raised hand is already there). */
function drawFollowed(o: OverlayInput, waiting: readonly Character[]): Box[] {
  const c = o.followed ? o.people.find((p) => p.sid === o.followed) : undefined;
  if (!c) return [];
  drawBeaconRing(o.ctx, ...feet(o.view, c), o.view.dpr, o.now, displaySwatch(c.palette.shirt));
  if (waiting.includes(c)) return [];
  const [x, y] = head(o.view, c);
  // Grows with the zoom so it reads as well as the person it points at; never under 3 px a pixel at fit zoom (PPL-13).
  const unit = Math.max(3 * o.view.dpr, Math.round(o.view.scale));
  return [drawFollowMarker(o.ctx, x, y, unit, o.now, displaySwatch(c.palette.shirt))];
}

/** Code cards over desks, and terminal pop-ups over open ground (BACK-04); returns their boxes. */
function drawCards(o: OverlayInput, controls: readonly Box[]): Box[] {
  const { ctx, view: v, now } = o;
  const cards: Box[] = [];
  const compact = v.scale / v.dpr < COMPACT_BELOW;
  for (const c of o.people) {
    const card = c.card();
    if (!card) continue;
    const place = { building: buildingTest(v), taken: [...controls, ...cards], compact, margin: EDGE * v.dpr };
    cards.push(card.kind === 'term' ? drawTermCard(ctx, v, c, card, now, o.safe, place) : drawCard(ctx, v, c, card, now, o.safe));
  }
  return cards;
}

/** Paint the screen layer; its cost shows as "overlay" (and "bubbles") in the frame probe (?perf, Shift+D). */
export function drawSceneOverlay(o: OverlayInput): void {
  timed('overlay', () => paintOverlay(o));
}

function paintOverlay(o: OverlayInput): void {
  const { ctx, view: v, now } = o;
  const controls = pageControls(ctx.canvas);
  const cards = drawCards(o, controls);
  drawFailingMonitors(o, cards);
  drawLinked(o);
  const waiting = o.people.filter(o.waiting);
  waiting.forEach((c) => drawBeaconRing(ctx, ...feet(v, c), v.dpr, now));
  const marker = drawFollowed(o, waiting);
  const hands = [...waiting.flatMap((c) => beaconBoxes(v.dpr, ...head(v, c))), ...marker];
  const tags = drawTags(ctx, tagsFor(o), tagMode(v.scale / v.dpr), v.dpr, [...hands, ...cards, ...controls], { width: v.width, height: v.height, margin: 4 * v.dpr });
  const bubbles = timed('bubbles', () => drawBubbles(o, [...hands, ...tags, ...cards, ...controls]));
  drawStamps(o, [...hands, ...tags, ...cards, ...bubbles, ...controls]);
  waiting.forEach((c) => drawBeaconHand(ctx, ...head(v, c), v.dpr, now, (waited(c.sid, true, now) ?? 0) > URGENT_MS));
  drawBossPrompt(ctx, v, o.boss);
  if (o.dog) drawPetHearts(ctx, v, o.dog, now);
}

/** The pet hearts, crisp at twice the screen pixel, over everything in the scene. */
function drawPetHearts(ctx: CanvasRenderingContext2D, v: View, dog: PetDog, now: number): void {
  for (const m of heartMarks(dog, v, now)) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(m.x, m.y);
    ctx.scale(m.px, m.px);
    drawSprite(ctx, 'iso-dog-heart', 0, 0, { alpha: m.alpha });
    ctx.restore();
  }
}
