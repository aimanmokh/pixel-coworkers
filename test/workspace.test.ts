import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LiveSource } from '../src/server/sources';
import { inWorkspace, projectSlug } from '../src/server/workspace';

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

describe('LiveSource with a workspace filter', () => {
  it('follows only the sessions the filter keeps', async () => {
    const root = await mkdtemp(join(tmpdir(), 'bullpen-ws-'));
    const line = JSON.stringify({ type: 'user', sessionId: 'x', timestamp: new Date().toISOString(), message: { content: 'hi' } });
    for (const [slug, sid] of [['c--w-shop', 'keep'], ['c--w-other', 'skip']] as const) {
      await mkdir(join(root, slug));
      await writeFile(join(root, slug, `${sid}.jsonl`), `${line}\n`);
    }
    const source = new LiveSource(root, 30 * 60_000, (p) => inWorkspace(p, ['c:\\w\\shop']));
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
