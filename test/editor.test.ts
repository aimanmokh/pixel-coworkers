import { afterEach, describe, expect, it } from 'vitest';
import { connectEditor, hasTerminal, launchedList, reachAnswer } from '../src/web/editor';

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

  it('acquires the VS Code API once however many parts of the page connect', () => {
    const sent: unknown[] = [];
    let acquired = 0;
    g.window = { __BULLPEN__: { ws: 'ws://x', editor: true } };
    g.acquireVsCodeApi = () => ((acquired += 1), { postMessage: (m: unknown) => sent.push(m) });
    connectEditor()?.({ type: 'newAgent' });
    connectEditor()?.({ type: 'welcomeSeen' });
    expect(acquired).toBe(1);
    expect(sent).toEqual([{ type: 'newAgent' }, { type: 'welcomeSeen' }]);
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

describe('the editor\'s answer about where a session runs', () => {
  const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

  it('reads only a well-formed answer for a real session id', () => {
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'send' })).toEqual({ sid: SID, route: 'send' });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'pick' })).toEqual({ sid: SID, route: 'pick' });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'copy' })).toEqual({ sid: SID, route: 'copy' });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'run' })).toBeNull();
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'paste', panels: 2, tip: true })).toEqual({ sid: SID, route: 'paste', panels: 2, tip: true });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'paste' })).toEqual({ sid: SID, route: 'paste', panels: 1, tip: false });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'paste', panels: -3, tip: 'yes' })).toEqual({ sid: SID, route: 'paste', panels: 1, tip: false });
    expect(reachAnswer({ type: 'reach', sid: SID, route: 'paste', panels: 1e9, tip: true })).toEqual({ sid: SID, route: 'paste', panels: 99, tip: true });
    expect(reachAnswer({ type: 'reach', sid: 'demo-ada', route: 'send' })).toBeNull();
    expect(reachAnswer({ type: 'launched', sid: SID, route: 'send' })).toBeNull();
    expect(reachAnswer(null)).toBeNull();
  });
});
