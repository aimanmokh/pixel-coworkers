import { describe, expect, it } from 'vitest';
import { CATALOG, CATALOG_CATEGORIES, catalogEntry, pieceLook, searchCatalog, wantedArt } from '../src/core/catalog';
import { chooseLook, LOOKS, type Look } from '../src/core/catalog-looks';
import { spriteFor } from '../src/core/layout-doc/facing';
import { ROTATIONS } from '../src/core/layout-doc/types';
import { PIECE_KINDS, PIECES } from '../src/core/pieces';
import { SPRITES } from '../src/web/sprites/index';

const kinds = (list: readonly { kind: string }[]): string[] => list.map((e) => e.kind);

describe('the furniture catalog', () => {
  it('lists every placeable kind once, with a label, category, sizes, keywords and a real thumbnail', () => {
    expect(kinds(CATALOG)).toEqual(PIECE_KINDS);
    for (const e of CATALOG) {
      expect(CATALOG_CATEGORIES, e.kind).toContain(e.category);
      expect(e.label.length, e.kind).toBeGreaterThan(0);
      expect(e.keywords.length, e.kind).toBeGreaterThan(0);
      expect(e.sizes.map((s) => [s.w, s.h]), e.kind).toEqual(PIECES[e.kind].sizes);
      expect(SPRITES.has(e.thumbnail), `${e.kind}: ${e.thumbnail}`).toBe(true);
    }
  });

  it('fills every category', () => {
    for (const c of CATALOG_CATEGORIES) expect(searchCatalog('', c).length, c).toBeGreaterThan(0);
  });

  it('searches labels, kinds and keywords by word prefix, and hides redundant facing kinds', () => {
    expect(kinds(searchCatalog('fridge'))).toEqual(['fridge']);
    expect(kinds(searchCatalog('book'))).toEqual(expect.arrayContaining(['shelf', 'bookcase', 'bookstack']));
    expect(kinds(searchCatalog('couch'))).toEqual(['sofa']);
    expect(kinds(searchCatalog('round table'))).toEqual(expect.arrayContaining(['roundTable', 'huddleTable']));
    expect(kinds(searchCatalog('desk', 'work'))).not.toContain('deskBack');
    expect(searchCatalog('desk', 'kitchen')).toEqual([]);
    expect(searchCatalog('zzz')).toEqual([]);
  });

  it('finds plurals, category names, split words and seats (QA-24)', () => {
    expect(kinds(searchCatalog('desks'))).toContain('desk');
    expect(kinds(searchCatalog('chairs'))).toEqual(expect.arrayContaining(['armchair', 'desk', 'table', 'canteenTable']));
    expect(kinds(searchCatalog('chair'))).toEqual(expect.arrayContaining(['armchair', 'desk', 'table']));
    expect(kinds(searchCatalog('ping pong'))).toEqual(['pingpong']);
    expect(kinds(searchCatalog('coffee machine'))).toContain('coffee');
    expect(searchCatalog('storage').length).toBe(searchCatalog('', 'storage').length);
    expect(searchCatalog('outdoor').length).toBe(searchCatalog('', 'outdoor').length);
    expect(kinds(searchCatalog('shelves'))).toEqual(expect.arrayContaining(['shelf']));
    expect(kinds(searchCatalog('boxes'))).toContain('parcels');
  });

  it('says which kinds turn: round and wall-bound pieces do not', () => {
    expect(catalogEntry('desk').rotates).toBe(true);
    expect(catalogEntry('sofa').rotates).toBe(true);
    for (const k of ['plant', 'roundTable', 'pod', 'whiteboard', 'pergola'] as const) expect(catalogEntry(k).rotates, k).toBe(false);
  });
});

describe('looks: a sprite for every side of every piece', () => {
  const sprites = (l: Look): string[] => [l.front, l.right, l.back, l.left].filter((s): s is string => !!s);

  it('names only sprites that exist', () => {
    for (const [kind, looks] of Object.entries(LOOKS)) for (const l of Object.values(looks)) for (const s of sprites(l)) expect(SPRITES.has(s), `${kind}: ${s}`).toBe(true);
  });

  it('agrees with the foundation facing table (spriteFor) wherever a front sprite exists', () => {
    const rotOf = { down: 0, left: 90, up: 180, right: 270 } as const;
    for (const looks of Object.values(LOOKS)) {
      for (const l of Object.values(looks)) {
        if (!l.front) continue;
        for (const [dir, rot] of Object.entries(rotOf)) {
          const mine = chooseLook(l, dir as keyof typeof rotOf);
          expect({ sprite: mine.sprite, flip: mine.flip, fallback: mine.fallback }, `${l.front} ${dir}`).toEqual(spriteFor(l as Parameters<typeof spriteFor>[0], rot));
        }
      }
    }
  });

  it('draws a turned desk from its back view and a sofa on its side from the side sprite', () => {
    expect(pieceLook({ kind: 'desk', x: 0, y: 0, rot: 180 })).toMatchObject({ sprite: 'iso-desk-back', flip: false });
    expect(pieceLook({ kind: 'deskBack', x: 0, y: 0 })).toMatchObject({ sprite: 'iso-desk-back', flip: false });
    expect(pieceLook({ kind: 'desk', x: 0, y: 0, rot: 270 })).toMatchObject({ sprite: 'iso-desk', flip: true });
    expect(pieceLook({ kind: 'sofa', x: 0, y: 0, rot: 270 })).toMatchObject({ sprite: 'iso-sofa-side', flip: false });
    expect(pieceLook({ kind: 'sofa', x: 0, y: 0, w: 1, h: 3 })).toMatchObject({ sprite: 'iso-sofa-side', flip: false });
    expect(pieceLook({ kind: 'sofa', x: 0, y: 0, w: 1, h: 3, rot: 90 })).toMatchObject({ sprite: 'iso-sofa', flip: false });
    expect(pieceLook({ kind: 'cabinet', x: 0, y: 0, rot: 90 })).toMatchObject({ sprite: 'iso-cabinet', flip: true });
    expect(pieceLook({ kind: 'plant', x: 0, y: 0, rot: 90 })).toMatchObject({ sprite: 'iso-plant', flip: false });
  });

  it('gives every rotatable kind all four facings, or an explicit fallback for the ones still wanted', () => {
    // The art list: rotatable kinds still drawn by a stand-in from some side. Keep it empty or shrinking.
    expect(wantedArt().map((a) => `${a.kind} ${a.w}x${a.h} ${a.rot}`)).toEqual([]);
    for (const e of CATALOG.filter((c) => c.rotates)) {
      for (const { w, h } of e.sizes) {
        for (const rot of ROTATIONS) {
          const look = pieceLook({ kind: e.kind, x: 0, y: 0, w, h, rot });
          expect(SPRITES.has(look.sprite), `${e.kind} ${w}x${h} ${rot}`).toBe(true);
        }
      }
    }
  });

  it('mirrors with a light fix: the +y and +x face tones swap', () => {
    const turned = pieceLook({ kind: 'bookcase', x: 0, y: 0, rot: 90 });
    expect(turned.flip).toBe(true);
    expect(turned.light).toBeDefined();
  });
});

describe('QA-42: no near-duplicate pieces in the catalog', () => {
  it('lists one mail desk: the station agents use, not also a "Mail service desk" drawn as the archive counter', () => {
    const labels = searchCatalog('mail').map((e) => e.label);
    expect(labels).toContain('Mail desk');
    expect(labels).not.toContain('Mail service desk');
    expect(catalogEntry('mailDesk').hidden).toBe(true);
  });

});
