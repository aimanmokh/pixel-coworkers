import { describe, expect, it } from 'vitest';
import { actionFor, SHEET, TOOL_KEYS } from '../src/web/editor-ui/shortcuts';

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('the editor keyboard map', () => {
  it.each([
    ['v', 'select'], ['b', 'footprint'], ['m', 'room'], ['w', 'wall'], ['d', 'door'],
    ['n', 'window'], ['f', 'floor'], ['p', 'furniture'], ['e', 'entrance'],
  ])('%s picks the %s tool', (k, tool) => {
    expect(actionFor(key(k))).toEqual({ id: 'tool', tool });
    expect(actionFor(key(k.toUpperCase(), { shiftKey: true }))).not.toEqual({ id: 'tool', tool });
  });

  it('R rotates clockwise, Shift+R, Q and . the other ways round', () => {
    expect(actionFor(key('r'))).toEqual({ id: 'rotate', by: 90 });
    expect(actionFor(key('R', { shiftKey: true }))).toEqual({ id: 'rotate', by: 270 });
    expect(actionFor(key('q'))).toEqual({ id: 'rotate', by: 270 });
    expect(actionFor(key('.'))).toEqual({ id: 'rotate', by: 90 });
  });

  it('maps the editing chords, with Cmd standing in for Ctrl', () => {
    expect(actionFor(key('z', { ctrlKey: true }))).toEqual({ id: 'undo' });
    expect(actionFor(key('z', { metaKey: true }))).toEqual({ id: 'undo' });
    expect(actionFor(key('Z', { ctrlKey: true, shiftKey: true }))).toEqual({ id: 'redo' });
    expect(actionFor(key('y', { ctrlKey: true }))).toEqual({ id: 'redo' });
    expect(actionFor(key('d', { ctrlKey: true }))).toEqual({ id: 'duplicate' });
    expect(actionFor(key('c', { ctrlKey: true }))).toEqual({ id: 'copy' });
    expect(actionFor(key('v', { ctrlKey: true }))).toEqual({ id: 'paste' });
    expect(actionFor(key('a', { ctrlKey: true }))).toEqual({ id: 'selectAll' });
    expect(actionFor(key('s', { ctrlKey: true }))).toEqual({ id: 'save' });
  });

  it('nudges with the arrows, five tiles with Shift', () => {
    expect(actionFor(key('ArrowLeft'))).toEqual({ id: 'nudge', dx: -1, dy: 0 });
    expect(actionFor(key('ArrowDown', { shiftKey: true }))).toEqual({ id: 'nudge', dx: 0, dy: 5 });
  });

  it('has keys for delete, escape, help, test mode and the building turn', () => {
    expect(actionFor(key('Delete'))).toEqual({ id: 'delete' });
    expect(actionFor(key('Backspace'))).toEqual({ id: 'delete' });
    expect(actionFor(key('Escape'))).toEqual({ id: 'escape' });
    expect(actionFor(key('?', { shiftKey: true }))).toEqual({ id: 'help' });
    expect(actionFor(key('t'))).toEqual({ id: 'test' });
    expect(actionFor(key('o'))).toEqual({ id: 'building' });
  });

  it('leaves other keys and Alt chords alone (the camera and the browser keep them)', () => {
    expect(actionFor(key('x'))).toBeNull();
    expect(actionFor(key('v', { altKey: true }))).toBeNull();
    expect(actionFor(key('+'))).toBeNull();
    expect(actionFor(key('F5'))).toBeNull();
  });

  it('gives every tool exactly one key, all different', () => {
    const keys = Object.values(TOOL_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(TOOL_KEYS.select).toBe('V');
  });

  it('lists every mapped action on the shortcuts sheet', () => {
    const labels = SHEET.flatMap((g) => g.rows.map((r) => r.label)).join(' | ');
    for (const word of ['Undo', 'Redo', 'Duplicate', 'Copy', 'Paste', 'Rotate', 'Delete', 'Nudge', 'Save', 'Try it', 'shortcuts', 'Select all']) expect(labels).toContain(word);
  });
});
