import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isLayoutKey } from '../src/core/layout-doc/project-key';
import { projectOfFolder, sessionProjectKey } from '../src/server/project-of';

describe('project keys on the server', () => {
  it('names a workspace folder by its last name and a key the layouts API accepts', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'bp-')), 'Shop');
    mkdirSync(dir);
    const p = projectOfFolder(dir);
    expect(p.name).toBe('Shop');
    expect(isLayoutKey(p.key)).toBe(true);
    expect(p.key.startsWith('shop-')).toBe(true);
    expect(p.key).not.toContain(tmpdir().toLowerCase().replace(/\\/g, '/'));
  });

  it('gives a session in that folder the same key as the workspace', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-ws-'));
    expect(sessionProjectKey(dir, 'whatever')).toBe(projectOfFolder(dir).key);
  });

  it('falls back to the name when a transcript has no folder', () => {
    expect(sessionProjectKey(null, 'app')).toMatch(/^app-n[0-9a-z]{11}$/);
  });
});
