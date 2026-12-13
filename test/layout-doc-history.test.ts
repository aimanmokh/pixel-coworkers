import { describe, expect, it } from 'vitest';
import {
  batch, canRedo, canUndo, editCommand, execute, hash53, isLayoutKey, MAX_UNDO, nameSlug, newHistory, projectKey,
  redo, seal, spriteFor, undo, type Command,
} from '../src/core/layout-doc';

interface Doc {
  readonly n: number;
  readonly tags: readonly string[];
}
const add = (k: number, mergeKey?: string): Command<Doc> => editCommand(`add ${k}`, (d) => ({ ...d, n: d.n + k }), mergeKey);
const tag = (t: string): Command<Doc> => editCommand(`tag ${t}`, (d) => ({ ...d, tags: [...d.tags, t] }));
const start: Doc = Object.freeze({ n: 0, tags: Object.freeze([]) as readonly string[] });

describe('commands and undo', () => {
  it('keep the law: the inverse applied after the command gives back the document', () => {
    for (const cmd of [add(3), tag('a'), batch('both', [add(1), tag('b'), add(2)])]) {
      expect(cmd.invert(start).apply(cmd.apply(start))).toEqual(start);
    }
  });

  it('undo and redo step through history and a new edit clears redo', () => {
    let h = newHistory(start);
    h = execute(h, add(1));
    h = execute(h, tag('x'));
    expect(h.doc).toEqual({ n: 1, tags: ['x'] });
    h = undo(h);
    expect(h.doc).toEqual({ n: 1, tags: [] });
    h = undo(h);
    expect(h.doc).toEqual(start);
    expect(canUndo(h)).toBe(false);
    h = redo(h);
    expect(h.doc).toEqual({ n: 1, tags: [] });
    h = execute(h, add(5));
    expect(canRedo(h)).toBe(false);
    expect(undo(undo(h)).doc).toEqual(start);
  });

  it('merges a drag into one step until sealed', () => {
    let h = newHistory(start);
    for (let i = 0; i < 5; i++) h = execute(h, add(1, 'drag:p1'));
    expect(h.undo).toHaveLength(1);
    h = execute(seal(h), add(1, 'drag:p1'));
    expect(h.undo).toHaveLength(2);
    expect(undo(undo(h)).doc).toEqual(start);
  });

  it('ignores commands that change nothing and caps the undo stack', () => {
    const h = newHistory(start);
    expect(execute(h, editCommand('noop', (d) => d))).toBe(h);
    let long = h;
    for (let i = 0; i < MAX_UNDO + 20; i++) long = execute(long, add(1));
    expect(long.undo).toHaveLength(MAX_UNDO);
  });

  it('undoes a batch in one step, in reverse order', () => {
    const h = execute(newHistory(start), batch('setup', [tag('a'), tag('b'), add(2)]));
    expect(h.doc).toEqual({ n: 2, tags: ['a', 'b'] });
    expect(undo(h).doc).toEqual(start);
    expect(redo(undo(h)).doc).toEqual(h.doc);
  });
});

describe('project keys', () => {
  it('are file-name safe, stable and tell same-named folders apart', () => {
    const a = projectKey({ cwd: 'C:\\Users\\me\\work\\app', name: 'app' }, true);
    expect(isLayoutKey(a)).toBe(true);
    expect(a).toMatch(/^app-[0-9a-z]{11}$/);
    expect(projectKey({ cwd: 'c:/users/me/work/app/', name: 'app' }, true)).toBe(a);
    expect(projectKey({ cwd: 'C:\\Users\\me\\other\\app', name: 'app' }, true)).not.toBe(a);
    expect(projectKey({ cwd: '/home/me/App', name: 'App' }, false)).not.toBe(projectKey({ cwd: '/home/me/app', name: 'app' }, false));
  });

  it('never carry the path, and fall back to the name when the folder is unknown', () => {
    const k = projectKey({ cwd: '/home/alice/secret-client/api', name: 'api' }, false);
    expect(k).not.toContain('alice');
    expect(k).not.toContain('secret');
    expect(projectKey({ cwd: null, name: 'My Shop!' }, true)).toMatch(/^my-shop-n[0-9a-z]{11}$/);
    expect(projectKey({ name: '../../etc' }, true)).toMatch(/^etc-n/);
    expect(nameSlug('***')).toBe('project');
    expect(isLayoutKey('../x')).toBe(false);
    expect(isLayoutKey('default')).toBe(true);
    expect(hash53('a')).not.toBe(hash53('b'));
  });
});

describe('sprite facings', () => {
  it('mirror the front for 270 and the back for 90, and stand in when a facing is missing', () => {
    const two = { front: 'iso-desk', back: 'iso-desk-back' };
    expect(spriteFor(two, 0)).toEqual({ sprite: 'iso-desk', flip: false, fallback: false });
    expect(spriteFor(two, 270)).toEqual({ sprite: 'iso-desk', flip: true, fallback: false });
    expect(spriteFor(two, 180)).toEqual({ sprite: 'iso-desk-back', flip: false, fallback: false });
    expect(spriteFor(two, 90)).toEqual({ sprite: 'iso-desk-back', flip: true, fallback: false });
    expect(spriteFor({ front: 'iso-printer' }, 180)).toEqual({ sprite: 'iso-printer', flip: false, fallback: true });
    expect(spriteFor({ front: 'iso-plant', symmetric: true }, 90)).toEqual({ sprite: 'iso-plant', flip: false, fallback: false });
    expect(spriteFor({ front: 'iso-logo', noMirror: true }, 270)).toEqual({ sprite: 'iso-logo', flip: false, fallback: true });
    expect(spriteFor({ front: 'a', right: 'a-r', left: 'a-l', back: 'a-b' }, 90)).toEqual({ sprite: 'a-l', flip: false, fallback: false });
  });
});
