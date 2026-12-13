import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, applyPlan } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, setOrientation } from '../src/core/layout-doc';
import { Civilians } from '../src/web/npc/civilians';
import { Traffic } from '../src/web/traffic';

/** When the building moves on its site the old street goes with it: no car left parked in the canteen. */
describe('the street empties when the office changes', () => {
  afterEach(() => applyPlan(MAIN));

  it('drops vehicles and passers-by from the old street', () => {
    const traffic = new Traffic();
    traffic.call('taxi', null);
    expect(traffic.vehicles.length).toBe(1);
    const civilians = new Civilians(7);
    (civilians.people as unknown[]).push({ x: 0, y: 0 });
    applyDoc(setOrientation(defaultDoc(), 180));
    expect(traffic.vehicles).toEqual([]);
    expect(civilians.people).toEqual([]);
    expect(civilians.queue.size).toBe(0);
  });
});
