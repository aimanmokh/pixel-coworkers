import { afterAll, describe, expect, it } from 'vitest';
import * as building from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { checkDoc, planTransform, type LayoutDoc } from '../src/core/layout-doc';
import type { Slot } from '../src/core/office';
import { reachableFrom } from '../src/core/plan-grid';
import { MIN_SIGN_TILES } from '../src/core/room-signs';
import { isFloorPatch, roomAtTile, typeOfRoom } from '../src/core/room-types';
import type { ToolKind } from '../src/core/types';
import { buildingRect, fitRect, SCENE_RECT } from '../src/web/camera-frame';
import { ISO_H, ISO_W } from '../src/web/iso-proj';
import { applyOfficeDoc, hireSpots, type LiveOffice } from '../src/web/office-reset';
import * as garden from '../src/web/site-garden';
import * as street from '../src/web/street-layout';
import { officeSim, tool, type OfficeSim } from './helpers/office-sim';
import { rawDoc, randomDoc } from './helpers/random-doc';

/**
 * Randomised layouts (docs/EDITOR.md, builder 5): many valid documents with random footprints,
 * plan turns, rooms, doors and furniture are applied to the live office, and everything derived
 * from the plan must hold up: no crash, every seat and slot reachable, the street and garden laid
 * out without overlaps, every labelled room signed, the camera framing the building, and a
 * simulated office day with nobody outside the footprint or standing in furniture. Seeds are
 * fixed, so a failure names a seed that replays it (randomDoc(seed)).
 */

const SEEDS = Array.from({ length: 40 }, (_, i) => 1000 + i * 7919);
const RAW_SEEDS = Array.from({ length: 24 }, (_, i) => 50 + i * 31);
const KINDS: readonly ToolKind[] = ['read', 'edit', 'bash', 'web', 'browser', 'plan', 'design', 'skill'];
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;

afterAll(() => building.applyPlan(MAIN));

function unreachable(): string[] {
  const reach = reachableFrom(building.GRID, building.DOOR);
  const spots: Slot[] = [...building.DESKS.map((d) => d.seat), ...building.HIRE_SEATS, ...Object.values(building.SLOTS).flat()];
  return spots.filter((s) => !reach.has(key(s))).map(key);
}

function streetProblems(): string[] {
  const out: string[] = [];
  const b = street.BUILDING;
  const lamps = street.LAMPS.map(([x]) => x);
  if (new Set(lamps).size !== lamps.length) out.push('two lamps on one kerb tile');
  for (const [x, y] of street.LAMPS) if (y !== street.KERB_Y || street.BIKE_RACKS.includes(x)) out.push(`lamp at ${x},${y}`);
  if (street.PAVEMENT.from !== b.y1 + 4 || street.CROSSING.from !== building.DOOR.x - 1) out.push('street not in front of the door');
  const planting = garden.SITE_PIECES.flatMap((g) => Array.from({ length: g.w }, (_, i) => `${g.x + i},${g.y}`));
  const trees = garden.SITE_TREES.map(key);
  if (new Set([...planting, ...trees]).size !== planting.length + trees.length) out.push('two garden things on one tile');
  for (const g of [...garden.SITE_PIECES, ...garden.SITE_TREES]) if (g.x <= b.x1 + 1 || g.y >= street.PAVEMENT.from) out.push(`garden piece at ${key(g)}`);
  for (const t of garden.SITE_TREES) if (street.groundKind(t.x, t.y) !== 'grass') out.push(`tree on ${street.groundKind(t.x, t.y)}`);
  for (const l of garden.GARDEN_LIGHTS) if (planting.includes(key(l)) || trees.includes(key(l))) out.push(`garden light on planting at ${key(l)}`);
  return out;
}

/** Rooms that should carry a name (indoor, not a corridor or a floor patch, big enough) and do not. */
function unsigned(): string[] {
  const plan = building.FLOORS[0]!;
  const signed = new Set(building.ROOM_SIGNS.map((s) => s.name));
  const tiles = (name: string): number => {
    const room = plan.rooms.find((r) => r.name === name)!;
    let n = 0;
    for (const q of [room.rect, ...(room.more ?? [])]) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (roomAtTile(plan, x, y) === room) n += 1;
    return n;
  };
  return plan.rooms
    .filter((r) => !r.outdoor && typeOfRoom(r) !== 'corridor' && !isFloorPatch(r, plan) && tiles(r.name) >= MIN_SIGN_TILES)
    .filter((r) => !signed.has(r.name))
    .map((r) => r.name);
}

function framed(): string[] {
  const inside = (r: { x: number; y: number; w: number; h: number }): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= ISO_W && r.y + r.h <= ISO_H;
  const out: string[] = [];
  if (!inside(buildingRect())) out.push(`building ${JSON.stringify(buildingRect())} outside ${ISO_W}x${ISO_H}`);
  if (!inside(fitRect())) out.push(`fit view ${JSON.stringify(fitRect())} outside ${ISO_W}x${ISO_H}`);
  if (SCENE_RECT.w !== ISO_W || SCENE_RECT.h !== ISO_H) out.push('scene rect not the picture');
  return out;
}

function busyOffice(): OfficeSim {
  const o = officeSim();
  const leads = Math.min(4, building.DESKS.length);
  for (let i = 0; i < leads; i++) o.lead(`lead${i}`, 0);
  for (let i = 0; i < Math.min(3, hireSpots().length); i++) o.hire(`hire${i}`, 'lead0', 0);
  for (const sid of o.chars.keys()) {
    for (let k = 0; k < 6; k++) {
      const at = 1500 + k * 4000 + (sid.length * 97) % 700;
      tool(sid, KINDS[(k + sid.length) % KINDS.length]!, at, 'npm test', 1500).forEach((ev) => o.push(sid, ev, at));
    }
  }
  return o;
}

/** Everyone in view stands inside the footprint and, once arrived, never on furniture. */
function misplaced(o: OfficeSim, now: number): string[] {
  const out: string[] = [];
  for (const c of o.chars.values()) {
    if (c.isHidden(now) || c.street) continue;
    const t = c.currentTile();
    if (!building.insideFloor(t.x, t.y)) out.push(`${now}: ${c.sid} outside at ${key(t)}`);
    else if (c.arrived() && building.GRID.blocked(t.x, t.y)) out.push(`${now}: ${c.sid} in furniture at ${key(t)}`);
  }
  return out;
}

function simulate(o: OfficeSim, toMs: number): string[] {
  const out: string[] = [];
  o.run(0, toMs, (now) => {
    if (now % 990 === 0) out.push(...misplaced(o, now));
  });
  return out;
}

describe('random layouts: everything derived from the plan', () => {
  const docs = new Map<number, LayoutDoc>(SEEDS.map((s) => [s, randomDoc(s)]));

  it.each(SEEDS)('seed %i: a valid document builds a working office, street, garden, signs and picture', (seed) => {
    const doc = docs.get(seed)!;
    expect(checkDoc(doc).ok).toBe(true);
    building.applyDoc(doc);
    expect(building.FRAME).toEqual(planTransform(doc.footprint, doc.orientation).frame);
    expect(unreachable()).toEqual([]);
    expect(streetProblems()).toEqual([]);
    expect(unsigned()).toEqual([]);
    expect(framed()).toEqual([]);
  }, 60_000);

  it.each(SEEDS.slice(0, 16))('seed %i: an office day keeps everyone inside and out of the furniture', (seed) => {
    building.applyDoc(docs.get(seed)!);
    expect(simulate(busyOffice(), 30_000).slice(0, 5)).toEqual([]);
  }, 120_000);

  it.each(SEEDS.slice(0, 8))('seed %i: switching layouts with people in re-seats everyone cleanly', (seed) => {
    building.applyDoc(docs.get(seed)!);
    const o = busyOffice();
    o.run(0, 6000);
    const office: LiveOffice = { chars: o.chars, overflow: new Map(), sim: o.sim, dog: { reset: () => undefined } as unknown as LiveOffice['dog'] };
    applyOfficeDoc(docs.get(SEEDS[(SEEDS.indexOf(seed) + 5) % SEEDS.length]!)!, office, 6000);
    expect(misplaced(o, 6000)).toEqual([]);
    for (const c of o.chars.values()) if (c.desk !== null) expect(building.DESKS[c.desk]!.seat).toMatchObject(c.currentTile());
    expect(simulate(o, 15_000).slice(0, 5)).toEqual([]);
  }, 120_000);
});

describe('random furniture anywhere: every seat reachable or reported', () => {
  it.each(RAW_SEEDS)('seed %i', (seed) => {
    const doc = rawDoc(seed);
    expect(() => building.applyDoc(doc)).not.toThrow();
    const lost = unreachable();
    if (lost.length > 0) expect(checkDoc(doc).issues.some((i) => i.severity === 'error')).toBe(true);
    expect(framed()).toEqual([]);
  }, 60_000);
});

describe('footprint tiles no room covers (unassigned floor)', () => {
  it.each(SEEDS.slice(0, 8))('seed %i: derive, sign and simulate without the lobby', (seed) => {
    const doc = randomDoc(seed);
    const bare = { ...doc, rooms: doc.rooms.filter((r) => r.type !== 'lobby') };
    expect(() => building.applyDoc(bare)).not.toThrow();
    expect(building.FLOORS[0]!.rooms.length).toBe(bare.rooms.length);
    expect(unreachable()).toEqual([]);
    expect(streetProblems()).toEqual([]);
    expect(framed()).toEqual([]);
    expect(simulate(busyOffice(), 15_000).slice(0, 5)).toEqual([]);
  }, 120_000);
});
