import { describe, expect, it } from 'vitest';
import { fitWithin, lowestScale, type Rect } from '../src/web/camera';
import { roveTarget } from '../src/web/editor-ui/dom';
import { keyOwner, type KeyContext } from '../src/web/editor-ui/key-scope';
import { nameError } from '../src/web/editor-ui/manager-state';
import { SHEET } from '../src/web/editor-ui/shortcuts';
import { messageMs, placingHint, whereText } from '../src/web/editor-ui/status-line';
import { compassSide, undoTitle } from '../src/web/editor-ui/toolbar';
import { TOOLS } from '../src/web/editor-ui/toolbar';
import { ABOUT } from '../src/web/editor-ui/tool-options';
import { defaultDoc } from '../src/core/layout-doc/default-doc';
import { withArticle } from '../src/core/layout-check';
import { TEMPLATES } from '../src/core/templates';

const ctx = (over: Partial<KeyContext>): KeyContext => ({ key: 'a', ctrlKey: false, metaKey: false, modal: false, typing: false, search: false, popover: false, widget: false, ...over });

describe('who owns a key while the editor is open (QA-16, QA-17, QA-36)', () => {
  it('leaves the arrows to the problems list and other focus-moving widgets', () => {
    expect(keyOwner(ctx({ key: 'ArrowDown', widget: true }))).toBe('pass');
    expect(keyOwner(ctx({ key: 'Home', widget: true }))).toBe('pass');
    expect(keyOwner(ctx({ key: 'ArrowDown' }))).toBe('editor');
  });

  it('still lets tool keys and Delete reach the editor from a widget', () => {
    expect(keyOwner(ctx({ key: 'v', widget: true }))).toBe('editor');
    expect(keyOwner(ctx({ key: 'Delete', widget: true }))).toBe('editor');
  });

  it('blocks the browser save page while a dialog, the tour or Try it is up', () => {
    expect(keyOwner(ctx({ key: 's', ctrlKey: true, modal: true }))).toBe('block');
    expect(keyOwner(ctx({ key: 'S', metaKey: true, modal: true }))).toBe('block');
    expect(keyOwner(ctx({ key: 'Escape', modal: true }))).toBe('pass');
  });

  it('saves from a text field (the rename is committed first) but leaves other typing alone', () => {
    expect(keyOwner(ctx({ key: 's', ctrlKey: true, typing: true }))).toBe('save');
    expect(keyOwner(ctx({ key: 'e', typing: true }))).toBe('pass');
  });

  it('Esc in the furniture search gives focus back', () => {
    expect(keyOwner(ctx({ key: 'Escape', typing: true, search: true }))).toBe('release');
    expect(keyOwner(ctx({ key: 'Escape', typing: true }))).toBe('pass');
  });
});

describe('roving focus skips disabled items (QA-36b)', () => {
  it('steps over a disabled item in either direction', () => {
    const enabled = [true, true, false, true];
    expect(roveTarget(enabled, 1, 'ArrowDown', 'y')).toBe(3);
    expect(roveTarget(enabled, 3, 'ArrowUp', 'y')).toBe(1);
    expect(roveTarget(enabled, 3, 'ArrowDown', 'y')).toBe(0);
    expect(roveTarget(enabled, 1, 'End', 'y')).toBe(3);
  });

  it('ignores keys off its axis', () => {
    expect(roveTarget([true, true], 0, 'ArrowRight', 'y')).toBeNull();
  });
});

describe('the street-side picker follows the compass (QA-38)', () => {
  it('moves to the side the arrow points at', () => {
    expect(compassSide('ArrowRight')).toBe('east');
    expect(compassSide('ArrowUp')).toBe('north');
    expect(compassSide('ArrowLeft')).toBe('west');
    expect(compassSide('ArrowDown')).toBe('south');
    expect(compassSide('x')).toBeNull();
  });
});

describe('the status line (QA-39, QA-42, QA-45)', () => {
  const doc = defaultDoc();
  it('gives coordinates near the plan but not far outside it', () => {
    expect(whereText(doc, { x: 5, y: 20 })).toMatch(/^x 5 · y 20/);
    expect(whereText(doc, { x: -46, y: -20 })).toBe('');
    expect(whereText(doc, { x: 200, y: 3 })).toBe('');
  });

  it('keeps longer messages up longer, within limits', () => {
    expect(messageMs('Saved.')).toBe(6000);
    expect(messageMs('x'.repeat(200))).toBeGreaterThan(9000);
    expect(messageMs('x'.repeat(2000))).toBe(15000);
  });

  it('uses an before a vowel when placing', () => {
    expect(placingHint('armchair')).toBe('Placing an armchair');
    expect(placingHint('desk')).toBe('Placing a desk');
  });
});

describe('wording (QA-40, QA-42)', () => {
  it('picks a or an', () => {
    expect(withArticle('easel')).toBe('an easel');
    expect(withArticle('archive check-out desk')).toBe('an archive check-out desk');
    expect(withArticle('coat rack')).toBe('a coat rack');
  });

  it('says whose name is missing', () => {
    expect(nameError('', 'room')).toBe('Give the room a name.');
    expect(nameError('')).toBe('Give the layout a name.');
  });

  it('describes the window tool as it works', () => {
    expect(ABOUT.window).toMatch(/Alt-click/);
    expect(ABOUT.window).toMatch(/[Dd]rag/);
    expect(TOOLS.find((t) => t.id === 'window')!.hint).toMatch(/Alt-click/);
  });

  it('does not double the brackets in the undo tooltip', () => {
    expect(undoTitle('Undo', 'Move desk (facing the camera)', 'Ctrl+Z')).toBe('Undo: move desk (facing the camera). Ctrl+Z');
  });

  it('counts the shipped office rooms right and uses its name', () => {
    const bullpen = TEMPLATES.find((t) => t.id === 'bullpen')!;
    const rooms = defaultDoc().rooms.length;
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
    expect(bullpen.blurb).toContain(`${words[rooms]} rooms`);
    expect(bullpen.doc().name).toBe(defaultDoc().name);
  });
});

describe('the shortcuts sheet (QA-43)', () => {
  const keys = SHEET.flatMap((g) => g.rows.map((r) => r.keys.join('+')));
  it('lists cut, the other rotations and the building turn keys', () => {
    expect(keys).toContain('Ctrl+X');
    expect(keys).toContain('Q');
    expect(keys).toContain('.');
    expect(keys.some((k) => k.includes('['))).toBe(true);
  });
});

describe('camera framing in the editor (QA-34, QA-35)', () => {
  const frame: Rect = { x: 0, y: 0, w: 800, h: 400 };
  it('fits the frame in the stage left free by the panels, centred there', () => {
    const f = fitWithin(1400, 900, { l: 70, t: 80, r: 320, b: 100 }, frame);
    expect(f.scale).toBeCloseTo(Math.min(1010 / 800, 720 / 400), 6);
    const freeCentreX = 70 + 1010 / 2;
    expect(1400 / 2 + (400 - f.cx) * f.scale).toBeCloseTo(freeCentreX, 3);
  });

  it('falls back to the whole stage when the panels leave too little', () => {
    const f = fitWithin(400, 300, { l: 70, t: 80, r: 320, b: 100 }, frame);
    expect(f.cx).toBe(400);
    expect(f.cy).toBe(200);
  });

  it('never zooms out past the scene width, unless that is needed to see the building', () => {
    const scene: Rect = { x: 0, y: 0, w: 2800, h: 1600 };
    expect(lowestScale(1400, scene, 1.2)).toBeCloseTo(0.5, 6);
    expect(lowestScale(2800, scene, 1.2)).toBe(1);
    expect(lowestScale(2800, scene, 0.8)).toBe(0.8);
  });
});

describe('piece names keep the number with the noun (QA-42)', () => {
  it('says "Desk 2 (facing the camera)", not "Desk (facing the camera) 2"', async () => {
    const { pieceNames } = await import('../src/core/editor/live-check');
    const names = [...pieceNames(defaultDoc()).values()];
    expect(names.some((n) => /^Desk \d+ \(facing the camera\)/.test(n))).toBe(true);
    expect(names.some((n) => /\) \d/.test(n))).toBe(false);
  });
});
