import { describe, expect, it } from 'vitest';
import { easelFrame, lampOn, sketchFor, swatchesFrom } from '../src/web/studio-life';

const card = (name: string, edits = 1) => ({ name, reads: 0, edits, added: 1, removed: 0 });

describe('the studio board', () => {
  it('is blank until any design work happens', () => {
    expect(easelFrame(false, [card('src/a.ts')])).toBe(0);
  });

  it('carries sketches once a design file has been edited', () => {
    expect(easelFrame(false, [card('src/a.ts'), card('web/style.css')])).toBe(1);
  });

  it('fills with diagrams while someone is designing, or after three design files', () => {
    expect(easelFrame(true, [])).toBe(2);
    expect(easelFrame(false, [card('a.css'), card('b.svg'), card('c.html')])).toBe(2);
  });

  it('counts only files that were edited, not just read', () => {
    expect(easelFrame(false, [card('a.css', 0)])).toBe(0);
  });
});

describe('the drawing desk', () => {
  it('sketches what is being designed: a wireframe for markup, swatches for styles, a curve for vector art', () => {
    expect(sketchFor([card('src/App.tsx')])).toBe('wire');
    expect(sketchFor([card('web/site.scss'), card('src/App.tsx')])).toBe('chips');
    expect(sketchFor([card('logo.svg')])).toBe('curve');
    expect(sketchFor([card('server.go')])).toBeNull();
  });

  it('switches its lamp on while designing, or at night with someone in the studio', () => {
    expect(lampOn(true, false, false)).toBe(true);
    expect(lampOn(false, true, true)).toBe(true);
    expect(lampOn(false, true, false)).toBe(false);
    expect(lampOn(false, false, true)).toBe(false);
  });
});

describe('swatches on the material shelf', () => {
  it('takes the newest colours added to a stylesheet, three at most, newest first and without repeats', () => {
    const lines = [
      { sign: '+' as const, text: '  color: #1F2A44;' },
      { sign: '-' as const, text: '  color: #ffffff;' },
      { sign: '+' as const, text: '  background: #e9dfd0; border-color: #1f2a44' },
      { sign: '+' as const, text: '  accent: #f5a;' },
    ];
    expect(swatchesFrom([], 'site.css', lines)).toEqual(['#ff55aa', '#1f2a44', '#e9dfd0']);
    expect(swatchesFrom(['#000000'], 'site.css', [{ sign: '+', text: 'a { color: #123456 }' }])).toEqual(['#123456', '#000000']);
  });

  it('ignores colours in anything but a stylesheet', () => {
    expect(swatchesFrom(['#000000'], 'theme.ts', [{ sign: '+', text: "const c = '#123456';" }])).toEqual(['#000000']);
  });
});
