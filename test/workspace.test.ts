import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LiveSource } from '../src/server/sources';
import { cwdInFolders, inWorkspace, projectSlug, workspaceFilter } from '../src/server/workspace';

describe('workspace filter', () => {
  it('encodes a folder the way Claude Code names its project directory', () => {
    expect(projectSlug('c:\\Users\\Aiman\\PhpstormProjects\\bosan')).toBe('c--Users-Aiman-PhpstormProjects-bosan');
    expect(projectSlug('/home/me/my.app')).toBe('-home-me-my-app');
  });

  it('keeps transcripts of the workspace folder and anything under it', () => {
    const folders = ['C:\\Users\\Aiman\\PhpstormProjects\\bosan'];
    const at = (slug: string): string => `/h/.claude/projects/${slug}/abc.jsonl`;
    expect(inWorkspace(at('c--Users-Aiman-PhpstormProjects-bosan'), folders)).toBe(true);
    expect(inWorkspace(at('c--Users-Aiman-PhpstormProjects-bosan-bullpen'), folders)).toBe(true);
    expect(inWorkspace(at('c--Users-Aiman-PhpstormProjects-broker'), folders)).toBe(false);
    expect(inWorkspace(at('c--Users-Aiman-PhpstormProjects-bosanx'), folders)).toBe(false);
  });

  it('works with Windows separators and keeps everything when no folder is open', () => {
    expect(inWorkspace('C:\\h\\.claude\\projects\\c--w-shop\\x.jsonl', ['c:\\w\\shop'])).toBe(true);
    expect(inWorkspace('/h/.claude/projects/-other/x.jsonl', [])).toBe(true);
  });
});

describe('matching by the recorded working folder', () => {
  it('keeps the folder and folders below it, not siblings with a longer name', () => {
    expect(cwdInFolders('/w/shop', ['/w/shop'], false)).toBe(true);
    expect(cwdInFolders('/w/shop/api', ['/w/shop/'], false)).toBe(true);
    expect(cwdInFolders('/w/shop-admin', ['/w/shop'], false)).toBe(false);
    expect(cwdInFolders('/w/Shop', ['/w/shop'], false)).toBe(false);
  });

  it('ignores case and separator style where the file system does', () => {
    expect(cwdInFolders('C:\\Users\\me\\Shop\\api', ['c:\\users\\me\\shop'], true)).toBe(true);
    expect(cwdInFolders('C:/Users/me/shop', ['C:\\Users\\me\\shop'], true)).toBe(true);
  });

  it('uses the recorded folder when there is one, else the directory name', () => {
    const keep = workspaceFilter(['/w/shop'], false);
    expect(keep('/h/projects/-w-shop-admin/x.jsonl', '/w/shop-admin')).toBe(false);
    expect(keep('/h/projects/-very-long-truncated-1a2b/x.jsonl', '/w/shop/deep/folder')).toBe(true);
    expect(keep('/h/projects/-w-shop/x.jsonl', null)).toBe(true);
    expect(workspaceFilter([], false)('/h/projects/-x/x.jsonl', '/anything')).toBe(true);
  });
});

describe('LiveSource with a workspace filter', () => {
  it('follows only the sessions the filter keeps', async () => {
    const root = await mkdtemp(join(tmpdir(), 'bullpen-ws-'));
    const line = (cwd: string): string => JSON.stringify({ type: 'user', sessionId: 'x', cwd, timestamp: new Date().toISOString(), message: { content: 'hi' } });
    for (const [slug, sid, cwd] of [['-w-shop', 'keep', '/w/shop'], ['-w-shop-admin', 'skip', '/w/shop-admin']] as const) {
      await mkdir(join(root, slug));
      await writeFile(join(root, slug, `${sid}.jsonl`), `${line(cwd)}\n`);
    }
    const source = new LiveSource(root, 30 * 60_000, workspaceFilter(['/w/shop'], false));
    source.start(() => undefined);
    try {
      await vi.waitFor(() => expect(source.sessions().length).toBeGreaterThan(0), { timeout: 3000 });
      await new Promise((r) => setTimeout(r, 500));
      expect(source.sessions().map((s) => s.sid)).toEqual(['keep']);
      const everything = new LiveSource(root);
      everything.start(() => undefined);
      await vi.waitFor(() => expect(everything.sessions().map((s) => s.sid).sort()).toEqual(['keep', 'skip']), { timeout: 3000 });
      everything.stop();
    } finally {
      source.stop();
      await rm(root, { recursive: true, force: true });
    }
  });
});
