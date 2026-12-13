import { checkDoc, defaultDoc, DOC_VERSION, ROTATIONS, turnPlan, type LayoutDoc, type PieceDoc, type Rect, type RoomDoc, type Rotation } from '../../src/core/layout-doc';
import type { PieceKind } from '../../src/core/pieces';
import { PIECES } from '../../src/core/pieces';
import { TINY_PIECES, TINY_SHELL } from './tiny-office';

/**
 * Random, VALID layout documents for the fuzz tests (test/layout-fuzz.test.ts): random footprints
 * (a box or an L with a narrower front), a working core taken from the tiny office template
 * against the back wall, a lobby round it, extra walled rooms, extra furniture of every group in
 * any rotation, the entrance anywhere on the street front, and the plan drawn in any of the four
 * turns (turnPlan with keepWorld, so the planning wall stays on a tall wall). The shipped office is
 * a template too. Every change is kept only when the document still has no errors (checkDoc), so
 * whatever comes out is something the editor could save.
 *
 * `rawDoc` is the same without the filter: furniture dropped anywhere, for "reachable or reported".
 */

export type Rng = () => number;

/** mulberry32: small, fast and seedable, so a failing seed can be replayed. */
export function rngOf(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (r: Rng, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
const ok = (doc: LayoutDoc): boolean => checkDoc(doc).ok;

/** Extra furniture tried at random: something from every group, with the sizes and rotations it allows. */
const EXTRA: readonly PieceKind[] = [
  'desk', 'desk', 'desk', 'deskBack', 'table', 'roundTable', 'canteenTable', 'studyDesk', 'sofa', 'coffeeTable', 'rug', 'bookcase', 'lockers',
  'plant', 'plant', 'planter', 'floorLamp', 'vending', 'fridge', 'cooler', 'armchair', 'beanbag', 'tvStand', 'credenza', 'rack', 'bin', 'reception', 'arcade', 'pingpong',
];

interface Frame {
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
  /** The front part's inset on the left and right (an L or T footprint), 0 for a box. */
  readonly inset: readonly [number, number];
  readonly backDepth: number;
}

function frameOf(r: Rng): Frame {
  const w = int(r, 21, 46);
  const h = int(r, 13, 40);
  const shaped = r() < 0.5 && h >= 18;
  const inset: [number, number] = shaped ? [int(r, 0, Math.floor((w - 12) / 2)), int(r, 0, Math.floor((w - 12) / 2))] : [0, 0];
  return { x0: int(r, 0, 8), y0: int(r, 0, 8), w, h, inset, backDepth: shaped ? int(r, 12, h - 4) : h };
}

function footprintOf(f: Frame): Rect[] {
  const back: Rect = { x: f.x0, y: f.y0, w: f.w, h: f.backDepth };
  if (f.backDepth >= f.h) return [back];
  const [l, rr] = f.inset;
  return [back, { x: f.x0 + l, y: f.y0 + f.backDepth, w: f.w - l - rr, h: f.h - f.backDepth }];
}

/** The tiny office's rooms, wall and pieces moved to (dx, dy), plus a lobby filling the rest of the footprint. */
function coreOf(f: Frame, r: Rng): Pick<LayoutDoc, 'rooms' | 'walls' | 'doorways' | 'furniture' | 'standing'> {
  const dx = f.x0 + int(r, 0, f.w - 21) - 1;
  const dy = f.y0 - 2;
  const at = (q: Rect): Rect => ({ ...q, x: q.x + dx, y: q.y + dy });
  const ids = ['deck', 'work', 'lounge'];
  const rooms: RoomDoc[] = TINY_SHELL.rooms.map((q, i) => ({
    id: ids[i]!,
    name: q.name,
    type: i === 0 ? 'terrace' : i === 1 ? 'work' : 'lounge',
    rects: [at(q.rect)],
    ...(q.outdoor ? { outdoor: true } : {}),
    floor: q.floor,
  }));
  const lobby: RoomDoc = { id: 'lobby', name: 'Lobby', type: 'lobby', rects: footprintOf(f), floor: 'iso-floor-oak' };
  return {
    rooms: [...rooms, lobby],
    walls: TINY_SHELL.wallRuns.map((w) => ({ ...w, x: w.x + dx, y: w.y + dy })),
    doorways: TINY_SHELL.doorways.map((d) => ({ x: d.x + dx, y: d.y + dy })),
    standing: TINY_SHELL.standing.map((s) => ({ ...s, x: s.x + dx, y: s.y + dy })),
    furniture: TINY_PIECES.map((p, i): PieceDoc => ({ id: `t${i + 1}`, ...p, x: p.x + dx, y: p.y + dy })),
  };
}

/** The front row's tiles (the world front for orientation 0), shuffled. */
function frontTiles(f: Frame, r: Rng): { x: number; y: number }[] {
  const [l, rr] = f.backDepth >= f.h ? [0, 0] : f.inset;
  const xs = Array.from({ length: f.w - l - rr }, (_, i) => f.x0 + l + i);
  return xs.map((x) => ({ x, y: f.y0 + f.h - 1, k: r() })).sort((a, b) => a.k - b.k).map(({ x, y }) => ({ x, y }));
}

/** A box-shaped starting document, the entrance on the first front tile that makes it valid. */
function baseDoc(r: Rng, seed: number): LayoutDoc | null {
  const f = frameOf(r);
  const draft: LayoutDoc = { version: DOC_VERSION, name: `Fuzz ${seed}`, orientation: 0, footprint: footprintOf(f), windows: [], entrance: { x: 0, y: 0 }, ...coreOf(f, r) };
  const top = draft.footprint[0]!;
  const windows = r() < 0.7 ? [{ x: top.x + int(r, 0, top.w - 3), y: top.y, len: 2, side: 'north' as const }] : [];
  for (const entrance of frontTiles(f, r).slice(0, 12)) {
    const doc = { ...draft, entrance, windows };
    if (ok(doc)) return doc;
  }
  return null;
}

/** A piece of a random kind, size and turn somewhere in the footprint's bounds. */
function randomPiece(r: Rng, doc: LayoutDoc, id: string): PieceDoc {
  const kind = pick(r, EXTRA);
  const sizes = PIECES[kind].sizes;
  const [w, h] = pick(r, sizes);
  const rot = pick(r, ROTATIONS);
  const b = doc.footprint[0]!;
  const x = int(r, b.x, b.x + b.w - 1);
  const y = int(r, b.y, b.y + doc.footprint.reduce((n, q) => Math.max(n, q.y + q.h), 0) - b.y - 1);
  const seats = PIECES[kind].seats === 'optional' && r() < 0.6 ? { chairs: true } : {};
  return { id, kind, x, y, ...(sizes.length > 1 ? { w, h } : {}), ...(rot !== 0 ? { rot } : {}), ...seats };
}

/** A walled room cut from the lobby along the front: a wall along its back edge with a two-tile door. */
function randomRoom(r: Rng, doc: LayoutDoc, n: number): LayoutDoc {
  const fp = doc.footprint.at(-1)!;
  const w = int(r, 5, Math.min(14, fp.w));
  const h = int(r, 4, 8);
  const x = int(r, fp.x, fp.x + fp.w - w);
  const y = fp.y + fp.h - h;
  const door = int(r, x, x + w - 2);
  const type = pick(r, ['meeting', 'library', 'canteen', 'studio', 'mail', 'other', 'server', 'archive'] as const);
  const room: RoomDoc = { id: `room-${n}`, name: `Room ${n}`, type, rects: [{ x, y: y + 1, w, h: h - 1 }], floor: 'iso-floor-carpet-sage' };
  return {
    ...doc,
    rooms: [room, ...doc.rooms],
    walls: [...doc.walls, { x, y, len: w, axis: 'x', kind: r() < 0.3 ? 'glass' : 'wall' }],
    doorways: [...doc.doorways, { x: door, y }, { x: door + 1, y }],
  };
}

/** Keep a change only when the document stays valid. */
const tryChange = (doc: LayoutDoc, next: LayoutDoc): LayoutDoc => (ok(next) ? next : doc);

function grow(r: Rng, start: LayoutDoc, tries: number): LayoutDoc {
  let doc = start;
  for (let i = 0; i < int(r, 0, 2); i++) doc = tryChange(doc, randomRoom(r, doc, i + 1));
  for (let i = 0; i < tries; i++) doc = tryChange(doc, { ...doc, furniture: [...doc.furniture, randomPiece(r, doc, `x${i + 1}`)] });
  return doc;
}

/** A valid random document for this seed (the shipped office as the template one time in five). */
export function randomDoc(seed: number, tries = 25): LayoutDoc {
  const r = rngOf(seed);
  const turn = pick(r, ROTATIONS) as Rotation;
  if (r() < 0.2) return turnPlan(grow(r, { ...defaultDoc(), name: `Shipped ${seed}` }, Math.floor(tries / 3)), turn, true);
  for (let attempt = 0; attempt < 20; attempt++) {
    const base = baseDoc(r, seed);
    if (base) return turnPlan(grow(r, base, tries), turn, true);
  }
  throw new Error(`no valid base document for seed ${seed}`);
}

/** The same kind of document with furniture dropped anywhere and no filter: often invalid. */
export function rawDoc(seed: number, pieces = 12): LayoutDoc {
  const r = rngOf(seed ^ 0x5bd1e995);
  const doc = randomDoc(seed, 0);
  return { ...doc, furniture: [...doc.furniture, ...Array.from({ length: pieces }, (_, i) => randomPiece(r, doc, `raw${i + 1}`))] };
}
