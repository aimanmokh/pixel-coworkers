import { afterEach, describe, expect, it } from 'vitest';
import { applyPlan } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, setOrientation, type LayoutDoc } from '../src/core/layout-doc';
import type { AgentEvent, ServerMessage } from '../src/core/types';
import { LayoutLive } from '../src/web/layout-live';

const KEY_A = 'shop-0000000000a';
const KEY_B = 'blog-0000000000b';

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

function rig(saved: Record<string, LayoutDoc>) {
  const applied: string[] = [];
  const notes: string[] = [];
  const live = new LayoutLive({
    fetchDoc: async (key) => saved[key] ?? null,
    apply: (doc) => applied.push(doc.name),
    notice: (t) => notes.push(t),
    storage: memoryStorage(),
  });
  return { live, applied, notes };
}

const named = (name: string, o: 0 | 90 = 0): LayoutDoc => ({ ...setOrientation(defaultDoc(), o), name });
const session = (sid: string, projectKey: string, lastActive = 1): AgentEvent => ({ t: 'session', sid, ts: 0, project: sid, lastActive, projectKey });
const hello = (sessions: AgentEvent[], project?: string): ServerMessage => ({ type: 'hello', mode: 'live', sessions, ...(project ? { project: { key: project, name: 'x' } } : {}) });
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('which office the page shows', () => {
  afterEach(() => applyPlan(MAIN));

  it('prefers the pin, then the workspace, then the most recent session, then the default', async () => {
    const { live } = rig({});
    expect(live.activeKey()).toBe('default');
    live.see(hello([session('s1', KEY_B, 1), session('s2', KEY_A, 5)]));
    expect(live.activeKey()).toBe(KEY_A);
    live.see(hello([], KEY_B));
    expect(live.activeKey()).toBe(KEY_B);
    await live.pin(KEY_A);
    expect(live.activeKey()).toBe(KEY_A);
    await live.pin(null);
    expect(live.activeKey()).toBe(KEY_B);
  });

  it('stays on the first project when sessions from another start', async () => {
    const { live } = rig({});
    live.see({ type: 'event', event: session('s1', KEY_A) });
    live.see({ type: 'event', event: session('s2', KEY_B) });
    expect(live.activeKey()).toBe(KEY_A);
  });

  it('loads the project office, else the default, else the shipped one', async () => {
    const a = rig({ [KEY_A]: named('A', 90), default: named('D') });
    a.live.see(hello([], KEY_A));
    await flush();
    expect([a.applied.at(-1), a.live.source]).toEqual(['A', 'project']);
    const d = rig({ default: named('D', 90) });
    d.live.see(hello([], KEY_A));
    await flush();
    expect([d.applied.at(-1), d.live.source]).toEqual(['D', 'default']);
    const s = rig({});
    s.live.see(hello([], KEY_A));
    await flush();
    expect(s.live.source).toBe('shipped');
  });

  it('applies a broadcast for the key in use and ignores others', async () => {
    const { live, applied } = rig({ [KEY_A]: named('A') });
    live.see(hello([], KEY_A));
    await flush();
    live.see({ type: 'layout', key: KEY_B, doc: named('B', 90) });
    expect(applied.at(-1)).toBe('A');
    live.see({ type: 'layout', key: 'default', doc: named('D', 90) });
    expect(applied.at(-1)).toBe('A');
    live.see({ type: 'layout', key: KEY_A, doc: named('A2', 90) });
    expect(applied.at(-1)).toBe('A2');
  });

  it('does not re-apply an office that has not changed (no re-seating churn)', async () => {
    const { live, applied } = rig({});
    live.see({ type: 'layout', key: 'default', doc: named('D', 90) });
    live.see({ type: 'layout', key: 'default', doc: named('D again', 90) });
    expect(applied).toEqual(['D']);
  });

  it('falls back to the old version 2 layout, and says when it is outdated', () => {
    const { live, notes } = rig({});
    live.legacy({ outdated: true, building: 'Old tower' });
    expect(live.source).toBe('shipped');
    expect(notes.length).toBe(1);
  });
});
