import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import {
  checkDoc, defaultDoc, docIssues, docPlan, migrateSavedV2, migrateV2, planTransform, ROTATIONS, setOrientation,
  streetEdge, streetSide, turnPlan, validateDoc, worldOf, type LayoutDoc,
} from '../src/core/layout-doc';
import { defaultLayout, layoutPlan } from '../src/core/layout-file';
import { expandPiece } from '../src/core/pieces';
import { rectTiles } from '../src/core/plan-derive';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const { building: _b, ...MAIN_PLAN } = MAIN;

describe('the shipped office through the version 3 model', () => {
  it('migrates to a document whose plan is the shipped plan, tile for tile', () => {
    const plan = docPlan(defaultDoc());
    const { building: _x, ...rest } = plan;
    expect(rest).toStrictEqual(MAIN_PLAN);
  });

  it('is a valid version 3 document with no issues at all', () => {
    expect(docIssues(defaultDoc())).toEqual([]);
    expect(validateDoc(defaultDoc())).toEqual(defaultDoc());
    expect(validateDoc(JSON.parse(JSON.stringify(defaultDoc())))).toEqual(defaultDoc());
  });

  it('keeps a repainted room and the furniture of a saved version 2 layout', () => {
    const saved = { ...defaultLayout(), floors: { Lobby: 'iso-floor-oak' } };
    const migrated = migrateSavedV2(saved) as LayoutDoc;
    const { building: _x, ...rest } = docPlan(migrated);
    const { building: _y, ...expected } = layoutPlan(saved);
    expect(rest).toStrictEqual(expected);
    expect(migrated.rooms.find((r) => r.name === 'Lobby')).toMatchObject({ type: 'lobby', floor: 'iso-floor-oak' });
  });

  it('migrates another shell (the tiny office) the same way', () => {
    const doc = migrateV2({ version: 2, building: 'Tiny', furniture: TINY_PIECES, floors: {} }, TINY_SHELL);
    const { name: _n, ...plan } = docPlan(doc);
    const { name: _m, ...expected } = layoutPlan({ version: 2, building: 'Tiny', furniture: TINY_PIECES, floors: {} }, TINY_SHELL);
    expect(plan).toStrictEqual(expected);
  });

  it('keeps an outdated version 2 file a marker, and ignores junk', () => {
    expect(migrateSavedV2({ version: 1, furniture: [], floors: {} })).toMatchObject({ outdated: true });
    expect(migrateSavedV2({ hello: 1 })).toBeNull();
  });
});

/** The shipped office turned on its site, its entrance moved to the middle of the new street side. */
function turned(o: (typeof ROTATIONS)[number]): LayoutDoc {
  const doc = setOrientation(defaultDoc(), o);
  const edge = streetEdge(doc);
  return o === 0 ? doc : { ...doc, entrance: edge[Math.floor(edge.length / 2)]! };
}

describe('turning the building on its site', () => {
  it('puts the chosen plan side on the street (the world front, +y)', () => {
    for (const o of ROTATIONS) {
      const doc = turned(o);
      const t = planTransform(doc.footprint, o);
      const front = Math.max(...doc.footprint.flatMap(rectTiles).map(t.tile).map((p) => p.y));
      expect(streetEdge(doc).every((p) => t.tile(p).y === front)).toBe(true);
      expect(streetSide(o)).toBe(['south', 'east', 'north', 'west'][o / 90]);
    }
  });

  it('keeps the same office: every piece, seat and slot maps through the transform', () => {
    const base = defaultDoc();
    for (const o of ROTATIONS) {
      const w = worldOf(setOrientation(base, o));
      base.furniture.forEach((p, i) => {
        const plan = expandPiece(p);
        const world = expandPiece(w.pieces[i]!);
        expect(world.seats).toEqual(plan.seats.map(w.transform.slot));
        expect(world.desk?.seat).toEqual(plan.desk ? w.transform.slot(plan.desk.seat) : undefined);
        for (const [station, slots] of Object.entries(plan.slots)) expect(world.slots[station as keyof typeof world.slots]).toEqual(slots.map(w.transform.slot));
      });
      expect(docPlan(setOrientation(base, o)).desks.length).toBe(MAIN.desks.length);
    }
  });

  it('says so when the entrance no longer faces the street', () => {
    const issues = docIssues(setOrientation(defaultDoc(), 90));
    expect(issues.map((i) => i.code)).toContain('entrance-not-street');
  });

  it('works a quarter turn round with the entrance moved (hidden back windows only warn)', () => {
    const c = checkDoc(turned(90));
    expect(c.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(c.issues.some((i) => i.code === 'window-hidden')).toBe(true);
    expect(c.ok).toBe(true);
  });
});

describe('turning the plan drawing', () => {
  it('comes back after four quarter turns', () => {
    const doc = defaultDoc();
    expect(turnPlan(turnPlan(turnPlan(turnPlan(doc, 90), 90), 90), 90)).toStrictEqual(doc);
  });

  it('leaves the office on screen unchanged when the orientation turns back with it', () => {
    const doc = defaultDoc();
    for (const by of [90, 180, 270] as const) {
      const { name: _a, ...before } = docPlan(doc);
      const { name: _b2, ...after } = docPlan(turnPlan(doc, by, true));
      expect(after).toStrictEqual(before);
    }
  });
});
