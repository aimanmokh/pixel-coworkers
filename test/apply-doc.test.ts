import { afterEach, describe, expect, it, vi } from 'vitest';
import * as building from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, frameFor, boundsOf, setOrientation, docPlan, ROTATIONS } from '../src/core/layout-doc';
import { firstRoomOfType } from '../src/core/room-types';
import { reachableFrom } from '../src/core/plan-grid';

describe('applyDoc', () => {
  afterEach(() => building.applyPlan(MAIN));

  it('builds the shipped office from its document, rooms typed', () => {
    building.applyDoc(defaultDoc());
    expect(building.FRAME).toEqual({ cols: 30, rows: 48 });
    expect(building.DOOR).toEqual(MAIN.entrance);
    expect(building.DESKS).toEqual(MAIN.desks);
    expect(building.ACTIVE_DOC?.name).toBe(defaultDoc().name);
    expect(firstRoomOfType(building.FLOORS[0]!, 'canteen')?.type).toBe('canteen');
  });

  it('re-frames the world for every orientation and keeps the door reachable', () => {
    for (const o of ROTATIONS) {
      const doc = setOrientation(defaultDoc(), o);
      building.applyDoc(doc);
      expect(building.FRAME).toEqual(frameFor(boundsOf(docPlan(doc).outline)));
      expect(building.GRID.w).toBe(building.FRAME.cols);
      expect(building.insideFloor(building.DOOR.x, building.DOOR.y)).toBe(true);
      expect(reachableFrom(building.GRID, building.DOOR).size).toBeGreaterThan(100);
      expect(building.WORLD_WINDOWS.length).toBe(doc.windows.length);
    }
  });

  it('tells listeners after every apply, in order, and lets them unregister', () => {
    const seen: string[] = [];
    const a = vi.fn(() => seen.push('a'));
    const offA = building.onPlanApplied(a);
    const offB = building.onPlanApplied(() => seen.push('b'));
    building.applyDoc(defaultDoc());
    offA();
    offB();
    building.applyPlan(MAIN);
    expect(seen).toEqual(['a', 'b']);
    expect(building.ACTIVE_DOC).toBeNull();
  });

  it('puts the door mid-front when a plan names no entrance', () => {
    const { entrance: _e, ...rest } = MAIN;
    building.applyPlan(rest);
    expect(building.DOOR.y).toBe(Math.max(...MAIN.outline.map((r) => r.y + r.h - 1)));
    expect(building.insideFloor(building.DOOR.x, building.DOOR.y)).toBe(true);
  });
});
