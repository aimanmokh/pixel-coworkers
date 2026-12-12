import { describe, expect, it } from 'vitest';
import { debugReport, DebugView, FrameRate } from '../src/web/debug';

describe('debug view', () => {
  it('reports connection, counts and one row per agent', () => {
    const text = debugReport({
      conn: 'open',
      mode: 'live',
      fps: 59.6,
      events: 1234,
      lastEventAgoMs: 1500,
      agents: [
        { sid: '0f6c2a9e-1111-2222', name: 'Adam', kind: 'lead', state: 'reading files', quietMs: 800, context: 0.42 },
        { sid: 'ab12', name: 'Jason', kind: 'hire', state: 'idle', quietMs: 95_000, context: null },
      ],
    });
    expect(text).toContain('conn    open (live)');
    expect(text).toContain('fps     60');
    expect(text).toContain('events  1234, last 1.5s ago');
    expect(text).toContain('0f6c2a9e  lead  Adam');
    expect(text).toContain('reading files');
    expect(text).toContain('42%');
    expect(text).toContain('1m35s');
    expect(text.split('\n').filter((l) => l.includes('Jason'))[0]).toContain('—');
  });

  it('says so when nothing has arrived yet', () => {
    const text = debugReport({ conn: 'connecting', mode: 'live', fps: 0, events: 0, lastEventAgoMs: null, agents: [] });
    expect(text).toContain('events  0, none yet');
    expect(text).toContain('(no agents)');
  });

  it('averages frame rate over recent frames', () => {
    const r = new FrameRate();
    for (let t = 0; t <= 1000; t += 20) r.tick(t);
    expect(Math.round(r.fps())).toBe(50);
  });

  it('adds extra sections (the sound trace) under the report, only while open', () => {
    const el = { hidden: true, textContent: '' } as unknown as HTMLElement;
    const view = new DebugView(el);
    let asked = 0;
    view.addSection(() => {
      asked += 1;
      return 'sound   on';
    });
    const collect = () => ({ conn: 'open', mode: 'live', agents: [] });
    view.frame(1000, collect);
    expect(asked).toBe(0);
    view.toggle();
    view.frame(2000, collect);
    expect(asked).toBe(1);
    expect(el.textContent).toContain('conn    open');
    expect(el.textContent).toContain('sound   on');
  });
});
