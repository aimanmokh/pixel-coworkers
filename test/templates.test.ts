import { describe, expect, it } from 'vitest';
import { checkDoc, parseDoc } from '../src/core/layout-doc';
import { fromTemplate, templateById, TEMPLATES } from '../src/core/templates';

describe('layout templates', () => {
  it('ships blank, the current office, a small studio and a big open office', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['blank', 'bullpen', 'small-studio', 'big-open-office']);
  });

  it.each(TEMPLATES.filter((t) => t.id !== 'blank').map((t) => [t.id, t] as const))('%s makes a working office with no issues at all', (_id, t) => {
    const c = checkDoc(t.doc());
    expect(c.issues).toEqual([]);
    expect(c.ok).toBe(true);
  });

  it('blank is a well formed building whose only issues are what the office still needs', () => {
    const c = checkDoc(fromTemplate('blank'));
    expect(c.doc).not.toBeNull();
    expect(c.issues.length).toBeGreaterThan(0);
    expect(c.issues.every((i) => i.code === 'office' && i.tiles.length === 0)).toBe(true);
  });

  it('stamps the template id and takes a new name', () => {
    const doc = fromTemplate('small-studio', 'Shop office');
    expect(doc).toMatchObject({ name: 'Shop office', template: 'small-studio' });
    expect(parseDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it('counts desks for the gallery cards and finds templates by id', () => {
    expect(templateById('big-open-office')?.desks).toBe(16);
    expect(templateById('bullpen')?.desks).toBe(12);
    expect(templateById('nope')).toBeNull();
  });
});
