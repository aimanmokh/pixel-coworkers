import { describe, expect, it } from 'vitest';
import { defaultDoc, setOrientation, type LayoutDoc } from '../src/core/layout-doc';
import type { AgentEvent, ServerMessage } from '../src/core/types';
import { FURNITURE_CATALOG } from '../src/web/editor-ui/catalog-source';
import { liveProjects } from '../src/web/editor-ui/live-office';
import { LayoutLive } from '../src/web/layout-live';

const KEY_A = 'shop-0000000000a';
const KEY_B = 'blog-0000000000b';
const session = (sid: string, project: string, projectKey: string, lastActive = 1): AgentEvent => ({ t: 'session', sid, ts: 0, project, lastActive, projectKey });
const named = (name: string, o: 0 | 90 = 0): LayoutDoc => ({ ...setOrientation(defaultDoc(), o), name });

function rig(): { live: LayoutLive; applied: string[] } {
  const applied: string[] = [];
  const live = new LayoutLive({ fetchDoc: async () => null, apply: (doc) => applied.push(doc.name), notice: () => undefined });
  return { live, applied };
}

describe('the editor catalog is builder 3s catalog', () => {
  it('searches the real catalog and draws tiles with its thumbnails', () => {
    const desks = FURNITURE_CATALOG.search('desk', null);
    expect(desks.some((e) => e.kind === 'desk')).toBe(true);
    expect(FURNITURE_CATALOG.entry('desk').sprite).toBeTruthy();
    expect(FURNITURE_CATALOG.search('', 'kitchen').every((e) => e.category === 'kitchen')).toBe(true);
    expect(FURNITURE_CATALOG.entry('plant').rotates).toBe(false);
    expect(FURNITURE_CATALOG.entry('cabinet').sizes.length).toBeGreaterThan(1);
  });
});

describe('the editor learns projects from LayoutLive', () => {
  it('names the workspace and the lead sessions, most recent first', () => {
    const { live } = rig();
    const hello: ServerMessage = { type: 'hello', mode: 'live', sessions: [session('s1', 'blog', KEY_B, 1), session('s2', 'shop', KEY_A, 5)], project: { key: KEY_A, name: 'shop' } };
    live.see(hello);
    const projects = liveProjects(() => live);
    expect(projects.workspace()).toEqual({ key: KEY_A, name: 'shop' });
    expect(projects.recent().map((p) => p.key)).toEqual([KEY_A, KEY_B]);
    live.see({ type: 'event', event: session('s3', 'blog', KEY_B, 9) });
    expect(projects.recent()[0]).toEqual({ key: KEY_B, name: 'blog' });
  });

  it('holds a shown draft against broadcasts until a refresh', () => {
    const { live, applied } = rig();
    live.show(named('Draft', 90), 'draft', 'default');
    live.see({ type: 'layout', key: 'default', doc: named('Other') });
    expect(applied).toEqual(['Draft']);
  });
});
