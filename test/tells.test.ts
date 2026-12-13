import { describe, expect, it } from 'vitest';
import type { AgentEvent, DiffLine } from '../src/core/types';
import { clock, STUCK_MS, Tells } from '../src/web/tells';

const ev = (e: Record<string, unknown>): AgentEvent => ({ sid: 's', ts: 0, ...e }) as AgentEvent;
const start = (id: string, kind: string, label = 'x', lines: DiffLine[] = []): AgentEvent => ev({ t: 'tool_start', id, tool: 'T', kind, label, lines });
const end = (id: string, ok = true, denied = false): AgentEvent => ev({ t: 'tool_end', id, ok, output: [], ...(denied ? { denied } : {}) });

describe('a clock for tells', () => {
  it('reads m:ss, and h:mm:ss past an hour', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(42_400)).toBe('0:42');
    expect(clock(192_000)).toBe('3:12');
    expect(clock(3_723_000)).toBe('1:02:03');
  });
});

describe('stuck tell (UI-F04)', () => {
  it('reports the oldest tool still running once it passes the limit', () => {
    const t = new Tells();
    t.apply(start('a', 'bash', 'npm test'), 1000);
    expect(t.stuck('s', 1000 + STUCK_MS - 1)).toBeNull();
    expect(t.stuck('s', 1000 + STUCK_MS + 5000)).toEqual({ label: 'npm test', kind: 'bash', ms: STUCK_MS + 5000 });
    t.apply(end('a'), 2000 + STUCK_MS);
    expect(t.stuck('s', 3000 + STUCK_MS)).toBeNull();
  });

  it('never calls a background process stuck, nor a question waiting on you', () => {
    const t = new Tells();
    t.apply(ev({ t: 'tool_start', id: 'b', tool: 'Bash', kind: 'bash', label: 'dev', lines: [], background: true }), 0);
    t.apply(start('q', 'ask'), 0);
    expect(t.stuck('s', 10 * STUCK_MS)).toBeNull();
  });

  it('forgets open tools when the turn ends or the session closes', () => {
    const t = new Tells();
    t.apply(start('a', 'bash'), 0);
    t.apply(ev({ t: 'turn_end' }), 10);
    expect(t.stuck('s', 10 * STUCK_MS)).toBeNull();
  });
});

describe('diff stamp (UI-F05)', () => {
  it('stamps "+adds −dels" when an edit lands, and nothing when it fails or changes nothing', () => {
    const t = new Tells();
    const lines: DiffLine[] = [{ sign: '+', text: 'a' }, { sign: '+', text: 'b' }, { sign: '-', text: 'c' }, { sign: ' ', text: 'd' }];
    t.apply(start('e', 'edit', 'cart.ts', lines), 0);
    t.apply(end('e'), 500);
    t.apply(start('f', 'edit', 'x.ts', lines), 600);
    t.apply(end('f', false), 700);
    t.apply(start('g', 'edit', 'y.ts', [{ sign: ' ', text: 'same' }]), 800);
    t.apply(end('g'), 900);
    expect(t.stamps(1000).map((s) => s.text)).toEqual(['+2 −1']);
    expect(t.stamps(500 + 10_000)).toEqual([]);
  });

  it('keeps one stamp per person, the newest, so a burst of edits never piles stamps up', () => {
    const t = new Tells();
    const one: DiffLine[] = [{ sign: '+', text: 'a' }];
    const two: DiffLine[] = [{ sign: '+', text: 'a' }, { sign: '+', text: 'b' }];
    t.apply(start('e', 'edit', 'a.ts', one), 0);
    t.apply(end('e'), 100);
    t.apply(start('f', 'edit', 'b.ts', two), 100);
    t.apply(end('f'), 100);
    expect(t.stamps(200).map((s) => s.text)).toEqual(['+2 −0']);
  });
});

describe('turn receipt (UI-F06)', () => {
  it('sums a turn from your prompt to its end', () => {
    const t = new Tells();
    t.apply(ev({ t: 'prompt', text: 'go' }), 0);
    t.apply(start('1', 'edit'), 1000);
    t.apply(end('1'), 1100);
    t.apply(start('2', 'edit'), 2000);
    t.apply(end('2'), 2100);
    t.apply(start('3', 'bash'), 3000);
    t.apply(end('3', false), 3100);
    t.apply(start('4', 'read'), 4000);
    t.apply(end('4'), 4100);
    expect(t.receipt('s', 192_000)).toBe('2 edits · 1 run · 1 read · 1 fail · 3:12');
  });

  it('says nothing for a turn without tool calls, and does not count refusals as failures', () => {
    const t = new Tells();
    t.apply(ev({ t: 'prompt', text: 'hi' }), 0);
    expect(t.receipt('s', 5000)).toBe('');
    t.apply(start('1', 'bash'), 10);
    t.apply(end('1', false, true), 20);
    expect(t.receipt('s', 5000)).toBe('1 run · 0:05');
  });
});
