import { describe, expect, it } from 'vitest';
import { Director } from '../src/core/director';
import type { AgentEvent, ToolKind } from '../src/core/types';

type ToolStart = Extract<AgentEvent, { t: 'tool_start' }>;
const start = (id: string, kind: ToolKind, label = id): ToolStart => ({
  t: 'tool_start',
  sid: 's',
  ts: 0,
  id,
  tool: kind,
  kind,
  label,
  lines: [],
});
const end = (id: string, ok = true): Extract<AgentEvent, { t: 'tool_end' }> => ({ t: 'tool_end', sid: 's', ts: 0, id, ok, output: [] });

/** Drive the director as the simulation would: arrive instantly at every new intent. */
function step(d: Director, now: number): ReturnType<Director['update']> {
  const cur = d.update(now);
  if (cur && cur.arrivedAt === null) d.arrive(now);
  return d.update(now);
}

describe('Director', () => {
  it('coalesces a burst of reads into one cabinet trip', () => {
    const d = new Director();
    ['a', 'b', 'c'].forEach((id) => d.push(start(id, 'read'), 0));
    expect(d.backlog()).toBe(1);
    expect(step(d, 0)).toMatchObject({ act: 'read', station: 'cabinet', count: 3 });
  });

  it('holds an action for its minimum time even if the tool finished instantly', () => {
    const d = new Director();
    d.push(start('a', 'read'), 0);
    d.push(end('a'), 1);
    d.push(start('b', 'edit'), 2);
    expect(step(d, 2)?.act).toBe('read');
    expect(step(d, 300)?.act).toBe('read');
    expect(step(d, 5000)?.act).toBe('type');
  });

  it('stays at a station until the real tool finishes', () => {
    const d = new Director();
    d.push(start('a', 'bash'), 0);
    d.push(start('b', 'edit'), 10);
    expect(step(d, 0)?.act).toBe('bash');
    expect(step(d, 4000)?.act).toBe('bash');
    d.push(end('a'), 4100);
    expect(step(d, 4200)?.act).toBe('type');
  });

  it('flags a probable permission wait when a quick tool hangs', () => {
    const d = new Director();
    d.push(start('a', 'edit'), 0);
    step(d, 0);
    expect(d.isWaiting(1000)).toBe(false);
    expect(d.isWaiting(4000)).toBe(true);
    d.push(end('a'), 4100);
    expect(d.isWaiting(4200)).toBe(false);
  });

  it('gives slow web research longer before suspecting a permission wait', () => {
    const d = new Director();
    d.push(start('w', 'web'), 0);
    step(d, 0);
    expect(d.isWaiting(5000)).toBe(false);
    expect(d.isWaiting(10_000)).toBe(true);
  });

  it('trusts an explicit waiting signal until the next real event', () => {
    const d = new Director();
    d.push(start('a', 'bash'), 0);
    step(d, 0);
    d.push({ t: 'waiting', sid: 's', ts: 0, reason: 'permission' }, 100);
    expect(d.isWaiting(200)).toBe(true);
    d.push(end('a'), 300);
    expect(d.isWaiting(400)).toBe(false);
  });

  it('never flags long-running bash as a permission wait', () => {
    const d = new Director();
    d.push(start('a', 'bash'), 0);
    step(d, 0);
    expect(d.isWaiting(20_000)).toBe(false);
  });

  it('treats AskUserQuestion as waiting immediately', () => {
    const d = new Director();
    d.push(start('q', 'ask'), 0);
    step(d, 0);
    expect(d.isWaiting(10)).toBe(true);
  });

  it('is waiting on you as soon as a question is asked, even while earlier work is still being shown', () => {
    const d = new Director();
    d.push(start('w', 'edit'), 0);
    step(d, 0);
    d.push(start('q', 'ask'), 100);
    expect(d.isWaiting(200)).toBe(true);
    d.push(end('q'), 300);
    expect(d.isWaiting(400)).toBe(false);
  });

  it('records pass/fail flashes', () => {
    const d = new Director();
    d.push({ ...start('a', 'bash'), label: '$ npm test' }, 0);
    d.push(end('a', true), 10);
    d.push(start('b', 'edit'), 20);
    d.push(end('b', false), 30);
    expect(d.takeFlashes().map((f) => f.kind)).toEqual(['pass', 'fail']);
    expect(d.takeFlashes()).toEqual([]);
  });

  it('shows a refusal as denied rather than a failure', () => {
    const d = new Director();
    d.push(start('a', 'edit'), 0);
    d.push({ ...end('a', false), denied: true }, 10);
    expect(d.takeFlashes().map((f) => f.kind)).toEqual(['denied']);
  });

  it('celebrates a successful git commit or push as shipped', () => {
    const d = new Director();
    d.push({ ...start('g', 'bash'), label: '$ git commit -m "fix: cart"' }, 0);
    d.push(end('g', true), 10);
    expect(d.takeFlashes().map((f) => f.kind)).toEqual(['ship']);
  });

  it('collects mail when a background task reports in', () => {
    const d = new Director();
    d.push({ t: 'notice', sid: 's', ts: 0, kind: 'task', text: 'Agent finished' }, 0);
    expect(step(d, 0)).toMatchObject({ act: 'mail', station: 'mail', label: 'Agent finished' });
  });

  it('never shows an action for less than 600ms, however far behind', () => {
    const d = new Director();
    const kinds: ToolKind[] = ['read', 'edit'];
    for (let i = 0; i < 20; i++) d.push(start(`b${i}`, kinds[i % 2]!), 0);
    for (let i = 0; i < 20; i++) d.push(end(`b${i}`), 0);
    const first = step(d, 0);
    expect(step(d, 500)).toBe(first);
    expect(step(d, 700)).not.toBe(first);
  });

  it('does not fold new work into an action that is already on screen', () => {
    const d = new Director();
    d.push(start('r1', 'read', 'a.ts'), 0);
    expect(step(d, 0)?.label).toBe('a.ts');
    d.push(start('r2', 'read', 'b.ts'), 10);
    expect(d.update(20)?.label).toBe('a.ts');
    expect(d.backlog()).toBe(2);
  });

  it('keeps reports when the backlog has to be trimmed', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'Report: all good' }, 0);
    d.push({ t: 'turn_end', sid: 's', ts: 0 }, 0);
    const kinds: ToolKind[] = ['read', 'edit'];
    for (let i = 0; i < 80; i++) d.push(start(`k${i}`, kinds[i % 2]!), 1);
    expect(step(d, 2)?.act).toBe('report');
  });

  it('caps the catch-up speed so walking never turns into teleporting', () => {
    const d = new Director();
    const kinds: ToolKind[] = ['read', 'edit'];
    for (let i = 0; i < 30; i++) d.push(start(`c${i}`, kinds[i % 2]!), 0);
    expect(d.speed()).toBeLessThanOrEqual(2.2);
  });

  it('tracks a streak of failures that a pass or the end of the turn clears', () => {
    const d = new Director();
    d.push(start('a', 'bash'), 0);
    d.push(end('a', false), 1);
    d.push(start('b', 'bash'), 2);
    d.push(end('b', false), 3);
    expect(d.failStreak()).toBe(2);
    d.push({ ...start('c', 'bash'), label: '$ npm test' }, 4);
    d.push(end('c', true), 5);
    expect(d.failStreak()).toBe(0);
  });

  it('labels a finished thought with how long it took', () => {
    const d = new Director();
    d.push({ t: 'thinking', sid: 's', ts: 0, durationMs: 38_000 }, 0);
    expect(step(d, 0)).toMatchObject({ act: 'think', label: 'thought for 38s' });
  });

  it('shows relief when tests finally pass after repeated failures', () => {
    const d = new Director();
    d.push(start('a', 'bash'), 0);
    d.push(end('a', false), 1);
    d.push(start('b', 'bash'), 2);
    d.push(end('b', false), 3);
    d.push({ ...start('c', 'bash'), label: '$ npm test' }, 4);
    d.push(end('c', true), 5);
    expect(d.takeFlashes().map((f) => f.kind)).toEqual(['fail', 'fail', 'recover']);
  });

  it.each([
    ['browser', 'kiosk', 'surf'],
    ['publish', 'print', 'publish'],
    ['design', 'studio', 'design'],
  ] as const)('sends %s work to the %s', (kind, station, act) => {
    const d = new Director();
    d.push(start('x', kind as ToolKind), 0);
    expect(step(d, 0)).toMatchObject({ station, act });
  });

  it('speeds up when the backlog grows', () => {
    const d = new Director();
    expect(d.speed()).toBe(1);
    const kinds: ToolKind[] = ['read', 'edit', 'bash', 'web', 'read', 'edit'];
    kinds.forEach((k, i) => d.push(start(`x${i}`, k), 0));
    expect(d.speed()).toBeGreaterThan(1.5);
  });

  it('clears the queue on interrupt', () => {
    const d = new Director();
    d.push(start('a', 'read'), 0);
    d.push(start('b', 'edit'), 0);
    d.push({ t: 'interrupt', sid: 's', ts: 0 }, 1);
    expect(d.update(2)).toBeNull();
    expect(d.takeFlashes().map((f) => f.kind)).toEqual(['interrupt']);
  });

  it('briefs a subagent in place and does not wait for it to finish', () => {
    const d = new Director();
    d.push({ ...start('a', 'agent', 'Draft copy'), tool: 'Agent' }, 0);
    d.push(start('b', 'edit'), 10);
    expect(step(d, 10)).toMatchObject({ act: 'delegate', station: 'here' });
    expect(step(d, 5000)?.act).toBe('type');
  });

  it('walks over to a peer for SendMessage', () => {
    const d = new Director();
    d.push({ ...start('m', 'agent', 'use MYR'), tool: 'SendMessage', target: 'ag7' }, 0);
    expect(step(d, 0)).toMatchObject({ act: 'message', station: 'peer', target: 'ag7', text: 'use MYR' });
  });

  it('caps the backlog so a hidden tab cannot pile up work forever', () => {
    const d = new Director();
    const kinds: ToolKind[] = ['read', 'edit'];
    for (let i = 0; i < 200; i++) d.push(start(`x${i}`, kinds[i % 2]!), 0);
    expect(d.backlog()).toBeLessThanOrEqual(40);
  });

  it('shows thinking, not idle, while the model is generating between events', () => {
    const d = new Director();
    d.push({ t: 'prompt', sid: 's', ts: 0, text: 'do it' }, 0);
    expect(step(d, 0)?.act).toBe('note');
    expect(step(d, 5000)?.act).toBe('think');
    d.push(start('a', 'read'), 6000);
    d.push(end('a'), 6100);
    expect(step(d, 6100)?.act).toBe('read');
    expect(step(d, 9000)?.act).toBe('think');
    d.push({ t: 'say', sid: 's', ts: 0, text: 'Done.' }, 9100);
    d.push({ t: 'turn_end', sid: 's', ts: 0 }, 9100);
    expect(step(d, 10_000)).toMatchObject({ act: 'report', text: 'Done.' });
    expect(step(d, 40_000)).toBeNull();
  });

  it('stops assuming the model is busy after a long silence', () => {
    const d = new Director();
    d.push({ t: 'prompt', sid: 's', ts: 0, text: 'x' }, 0);
    step(d, 0);
    expect(step(d, 5000)?.act).toBe('think');
    expect(step(d, 20 * 60_000)).toBeNull();
  });

  it('reads the final reply out at the boss desk instead of a canned line', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'All 24 tests pass now.' }, 0);
    d.push({ t: 'turn_end', sid: 's', ts: 0 }, 0);
    expect(d.backlog()).toBe(1);
    expect(step(d, 0)).toMatchObject({ act: 'report', station: 'boss', text: 'All 24 tests pass now.' });
  });

  it('holds a long line, thought or teammate message long enough to read in full (bubbles no longer cut text)', () => {
    const long = 'word '.repeat(120).trim();
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: long }, 0);
    expect(step(d, 0)?.minHold).toBeGreaterThan(40_000);
    const t = new Director();
    t.push({ t: 'thinking', sid: 's', ts: 0, text: long }, 0);
    expect(step(t, 0)?.minHold).toBeGreaterThan(40_000);
  });

  it('does not rush a line being read when work backs up behind it (the text is shown in full)', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'word '.repeat(40).trim() }, 0);
    const said = step(d, 0)!;
    const kinds: ToolKind[] = ['read', 'edit', 'bash', 'web', 'read', 'edit', 'bash'];
    kinds.forEach((k, i) => d.push(start(`x${i}`, k), 0));
    kinds.forEach((_, i) => d.push(end(`x${i}`), 0));
    expect(d.speed()).toBeGreaterThan(1.5);
    expect(step(d, said.minHold - 100)).toBe(said);
    expect(step(d, said.minHold + 100)).not.toBe(said);
  });

  it('keeps the short-line hold as it was', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'Done.' }, 0);
    expect(step(d, 0)?.minHold).toBe(2500);
  });

  it('holds a long reply long enough to read every page', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'word '.repeat(600) }, 0);
    d.push({ t: 'turn_end', sid: 's', ts: 0 }, 0);
    const report = step(d, 0);
    expect(report?.minHold).toBeGreaterThan(60_000);
    expect(step(d, 30_000)).toBe(report);
  });

  it('leaves the boss desk early once you send a new message', () => {
    const d = new Director();
    d.push({ t: 'say', sid: 's', ts: 0, text: 'word '.repeat(600) }, 0);
    d.push({ t: 'turn_end', sid: 's', ts: 0 }, 0);
    step(d, 0);
    d.push({ t: 'prompt', sid: 's', ts: 0, text: 'next thing' }, 5000);
    expect(step(d, 12_000)?.act).toBe('note');
  });

  it('keeps thinking going until something else happens', () => {
    const d = new Director();
    d.push({ t: 'thinking', sid: 's', ts: 0 }, 0);
    expect(step(d, 0)?.act).toBe('think');
    expect(step(d, 8000)?.act).toBe('think');
    d.push(start('a', 'read'), 8000);
    expect(step(d, 8001)?.act).toBe('read');
  });
});
