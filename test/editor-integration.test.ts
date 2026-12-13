import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyDoc, applyPlan } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, setOrientation, type LayoutDoc } from '../src/core/layout-doc';
import type { AgentEvent, ServerMessage } from '../src/core/types';
import { FURNITURE_CATALOG } from '../src/web/editor-ui/catalog-source';
import type { LiveOffice } from '../src/web/editor-ui/host';
import { DraftShape, liveProjects, shapeOf } from '../src/web/editor-ui/live-office';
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

describe('the draft building follows live while editing', () => {
  afterEach(() => {
    vi.useRealTimers();
    applyPlan(MAIN);
  });

  function office(): LiveOffice & { tried: LayoutDoc[]; restored: number } {
    const o = { tried: [] as LayoutDoc[], restored: 0, apply: () => undefined, tryDraft: (d: LayoutDoc) => void o.tried.push(d), restore: () => void (o.restored += 1) };
    return o;
  }

  it('puts a turned draft live (throttled) but not a furniture-only change, and restores on stop', () => {
    vi.useFakeTimers();
    applyDoc(defaultDoc());
    const o = office();
    const shape = new DraftShape(o);
    shape.follow({ ...defaultDoc(), furniture: [] });
    vi.advanceTimersByTime(300);
    expect(o.tried).toEqual([]);
    const turned = setOrientation(defaultDoc(), 90);
    shape.follow(turned);
    shape.follow(turned);
    vi.advanceTimersByTime(300);
    expect(o.tried).toEqual([turned]);
    shape.stop();
    expect(o.restored).toBe(1);
    expect(shapeOf(turned)).not.toBe(shapeOf(defaultDoc()));
  });
});
