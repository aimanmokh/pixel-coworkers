import { describe, expect, it } from 'vitest';
import { isLayoutKey } from '../src/core/layout-doc/project-key';
import { ReplaySource, startFrom } from '../src/server/sources';

describe('where a session is followed from', () => {
  it('reads a session born after start from the beginning', () => {
    expect(startFrom(undefined, true)).toBe('start');
  });
  it('joins an older session at its end', () => {
    expect(startFrom(undefined, false)).toBe('end');
  });
  it('resumes a session it followed before at the same place, never from the start', () => {
    expect(startFrom(1234, true)).toBe(1234);
    expect(startFrom(1234, false)).toBe(1234);
  });
});

describe('the replayed demo names its projects (QA-33 g)', () => {
  it('gives every replayed lead session a layout key, so the project switcher lists it', async () => {
    const src = new ReplaySource('fixtures/demo.jsonl', 1);
    src.start(() => undefined);
    await new Promise((r) => setTimeout(r, 200));
    src.stop();
    const leads = src.sessions().filter((e) => e.t === 'session');
    expect(leads.length).toBeGreaterThan(0);
    for (const s of leads) expect(s.t === 'session' && isLayoutKey(s.projectKey)).toBe(true);
  });
});
