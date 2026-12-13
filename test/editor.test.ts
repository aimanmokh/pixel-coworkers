import { afterEach, describe, expect, it } from 'vitest';
import { connectEditor, hasTerminal, launchedList } from '../src/web/editor';

describe('editor link', () => {
  it('offers a terminal only for real top-level sessions', () => {
    expect(hasTerminal('0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab', false)).toBe(true);
    expect(hasTerminal('0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab', true)).toBe(false);
    expect(hasTerminal('demo-shop-api', false)).toBe(false);
  });
});

describe('connectEditor', () => {
  const g = globalThis as Record<string, unknown>;
  afterEach(() => {
    delete g.window;
    delete g.acquireVsCodeApi;
  });

  it('posts requests to the editor when the extension marked the page as an editor view', () => {
    const sent: unknown[] = [];
    g.window = { __BULLPEN__: { ws: 'ws://x', editor: true } };
    g.acquireVsCodeApi = () => ({ postMessage: (m: unknown) => sent.push(m) });
    const editor = connectEditor();
    editor?.({ type: 'newAgent' });
    expect(sent).toEqual([{ type: 'newAgent' }]);
  });

  it('stays off in a browser tab and in the demo panel', () => {
    g.window = {};
    expect(connectEditor()).toBeNull();
    g.window = { __BULLPEN__: { ws: 'ws://x', editor: false } };
    g.acquireVsCodeApi = () => ({ postMessage: () => undefined });
    expect(connectEditor()).toBeNull();
  });
});

describe('sessions the editor launched', () => {
  const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

  it('reads only a well-formed list of real session ids from the extension', () => {
    expect(launchedList({ type: 'launched', sids: [SID] })).toEqual([SID]);
    expect(launchedList({ type: 'launched', sids: [SID, 'demo-ada', 4] })).toEqual([SID]);
    expect(launchedList({ type: 'launched', sids: 'all' })).toBeNull();
    expect(launchedList({ type: 'talk', sids: [SID] })).toBeNull();
    expect(launchedList(null)).toBeNull();
  });
});
