import { describe, expect, it } from 'vitest';
import { MAX_TALK } from '../src/core/talk';
import { blocksBossKeys, dismissTip, footerNote, openTalk, tipShown, pageRoute, reachRoute, routeLabel, submitTalk, talkKey, typeInto, withRoute } from '../src/web/talk-box';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

describe('the talk box state', () => {
  it('opens empty for one agent, with the route it will take', () => {
    const box = openTalk(SID, 'Ada', 'send');
    expect(box).toEqual({ sid: SID, name: 'Ada', text: '', route: 'send', panels: 0, tip: false });
  });

  it('suppresses the boss keys only while open', () => {
    expect(blocksBossKeys(null)).toBe(false);
    expect(blocksBossKeys(openTalk(SID, 'Ada', 'send'))).toBe(true);
  });

  it('caps the text at the limit', () => {
    const box = typeInto(openTalk(SID, 'Ada', 'send'), 'y'.repeat(MAX_TALK + 50));
    expect(box.text).toHaveLength(MAX_TALK);
  });

  it('Enter sends, Shift+Enter is a newline, Esc closes, anything else is typing', () => {
    expect(talkKey({ key: 'Enter', shiftKey: false, isComposing: false })).toBe('send');
    expect(talkKey({ key: 'Enter', shiftKey: true, isComposing: false })).toBe('newline');
    expect(talkKey({ key: 'Escape', shiftKey: false, isComposing: false })).toBe('close');
    expect(talkKey({ key: 'e', shiftKey: false, isComposing: false })).toBeNull();
    expect(talkKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBeNull();
  });

  it('submits cleaned text, or nothing when there is nothing to say', () => {
    expect(submitTalk(typeInto(openTalk(SID, 'Ada', 'send'), ' go\u001b '))).toBe('go');
    expect(submitTalk(typeInto(openTalk(SID, 'Ada', 'send'), '  '))).toBeNull();
  });
});

describe('what Enter will do, said up front', () => {
  const launched = new Set([SID]);

  it('sends in the editor to a session Pixel Coworkers launched', () => {
    expect(pageRoute({ sid: SID, editor: true, launched, terminal: true })).toBe('send');
  });

  it('looks for the terminal of its other sessions, and copies in the page for the browser, demo people and helpers', () => {
    expect(pageRoute({ sid: SID, editor: true, launched: new Set(), terminal: true })).toBe('finding');
    expect(pageRoute({ sid: SID, editor: false, launched, terminal: true })).toBe('copy-local');
    expect(pageRoute({ sid: 'demo-ada', editor: true, launched, terminal: false })).toBe('copy-local');
  });

  it('labels each', () => {
    expect(routeLabel('send')).toBe('Enter: send to terminal');
    expect(routeLabel('finding')).toBe('Enter: send (looking for its terminal…)');
    expect(routeLabel('pick')).toBe('Enter: choose its terminal, then send');
    expect(routeLabel('copy-editor')).toBe('Enter: copy (not in a VS Code terminal)');
    expect(routeLabel('copy-local')).toBe('Enter: copy to clipboard');
    expect(routeLabel('paste')).toBe('Enter: paste into Claude panel (then press Enter)');
  });
});

describe('the editor\'s answer about a session\'s terminal', () => {
  it('maps the answer to a route', () => {
    expect(reachRoute('send')).toBe('send');
    expect(reachRoute('pick')).toBe('pick');
    expect(reachRoute('copy')).toBe('copy-editor');
  });

  it('updates the open box only for the session it was asked about', () => {
    const box = openTalk(SID, 'Ada', 'finding');
    expect(withRoute(box, SID, 'send')?.route).toBe('send');
    expect(withRoute(box, '11111111-2222-4333-8444-555555555555', 'send')).toBe(box);
    expect(withRoute(null, SID, 'send')).toBeNull();
  });

  it('never upgrades a page-only copy box', () => {
    const box = openTalk(SID, 'Ada', 'copy-local');
    expect(withRoute(box, SID, 'send')).toBe(box);
  });
});

describe('a session in the Claude Code chat panel', () => {
  it('maps the paste answer and keeps how many panels there are and the tip', () => {
    expect(reachRoute('paste')).toBe('paste');
    const box = withRoute(openTalk(SID, 'Ada', 'finding'), SID, 'paste', { panels: 2, tip: true });
    expect(box).toMatchObject({ route: 'paste', panels: 2, tip: true });
  });

  it('says it goes to the active panel only when several panels are live', () => {
    const one = withRoute(openTalk(SID, 'Ada', 'finding'), SID, 'paste', { panels: 1, tip: false })!;
    const two = withRoute(openTalk(SID, 'Ada', 'finding'), SID, 'paste', { panels: 2, tip: false })!;
    expect(footerNote(one)).toBeNull();
    expect(footerNote(two)).toBe('Goes to the active Claude panel');
    expect(footerNote(withRoute(two, SID, 'send')!)).toBeNull();
  });

  it('shows the tip for a panel session until it is dismissed', () => {
    const box = withRoute(openTalk(SID, 'Ada', 'finding'), SID, 'paste', { panels: 1, tip: true })!;
    expect(tipShown(box)).toBe(true);
    expect(tipShown(dismissTip(box))).toBe(false);
    expect(tipShown(openTalk(SID, 'Ada', 'send'))).toBe(false);
  });

  it('drops the tip and the panel count when the route changes away from paste', () => {
    const box = withRoute(openTalk(SID, 'Ada', 'finding'), SID, 'paste', { panels: 3, tip: true })!;
    expect(withRoute(box, SID, 'send')).toMatchObject({ route: 'send', panels: 0, tip: false });
  });
});
