import { afterEach, describe, expect, it } from 'vitest';
import * as building from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { boundsOf, defaultDoc, docPlan, setOrientation } from '../src/core/layout-doc';
import * as street from '../src/web/street-layout';
import * as garden from '../src/web/site-garden';
import * as proj from '../src/web/iso-proj';
import * as camera from '../src/web/camera-frame';
import * as pavement from '../src/web/npc/pavement';
import * as traffic from '../src/web/traffic';

describe('the site follows the live plan', () => {
  afterEach(() => building.applyPlan(MAIN));

  it('re-derives the street, garden, picture and pavement when the building turns', () => {
    const before = { origin: proj.isoPoint(0, 0)[0], w: proj.ISO_W, h: proj.ISO_H, pave: street.PAVEMENT.from, from: pavement.SCENE_TO };
    const doc = setOrientation(defaultDoc(), 90);
    building.applyDoc(doc);
    const b = boundsOf(docPlan(doc).outline);
    expect(street.BUILDING).toEqual(b);
    expect(street.PAVEMENT.from).toBe(b.y1 + 4);
    expect(street.DOOR_X).toBe(building.DOOR.x);
    expect(street.CROSSING.from).toBe(building.DOOR.x - 1);
    expect(traffic.NEAR_LANE_Y).toBe(street.NEAR_LANE_Y);
    for (const g of garden.SITE_PIECES) expect(g.x).toBeGreaterThan(b.x1 + 1);
    for (const t of garden.SITE_TREES) expect(t.y).toBeLessThan(street.PAVEMENT.from);
    // A quarter turn keeps the picture's size (cols + rows) but moves the building in it
    expect(proj.isoPoint(0, 0)[0]).not.toBe(before.origin);
    expect(camera.SCENE_RECT).toEqual({ x: 0, y: 0, w: proj.ISO_W, h: proj.ISO_H });
    expect(street.PAVEMENT.from).not.toBe(before.pave);
    expect(pavement.SCENE_TO).not.toBe(before.from);
    building.applyPlan(MAIN);
    expect([proj.ISO_W, proj.ISO_H, street.PAVEMENT.from, pavement.SCENE_TO]).toEqual([before.w, before.h, before.pave, before.from]);
  });

  it('grows the picture for a bigger building and fits a canvas to it', () => {
    const before = proj.ISO_W;
    const doc = defaultDoc();
    const big = { ...doc, footprint: [...doc.footprint, { x: 29, y: 2, w: 20, h: 10 }] };
    building.applyDoc(big);
    expect(proj.ISO_W).toBeGreaterThan(before);
    const c = { width: 1, height: 1 };
    expect(proj.fitPicture(c)).toBe(true);
    expect(c).toEqual({ width: proj.ISO_W, height: proj.ISO_H });
    expect(proj.fitPicture(c)).toBe(false);
  });
});
