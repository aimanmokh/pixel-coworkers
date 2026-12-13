import { describe, expect, it } from 'vitest';
import { MAX_TALK } from '../src/core/talk';
import { blocksBossKeys, openTalk, pageRoute, routeLabel, submitTalk, talkKey, typeInto } from '../src/web/talk-box';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

describe('the talk box state', () => {
  it('opens empty for one agent, with the route it will take', () => {
    const box = openTalk(SID, 'Ada', 'send');
    expect(box).toEqual({ sid: SID, name: 'Ada', text: '', route: 'send' });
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

  it('sends in the editor to a session Bullpen launched', () => {
    expect(pageRoute({ sid: SID, editor: true, launched, terminal: true })).toBe('send');
  });

  it('copies through the editor for its other sessions, and in the page for the browser, demo people and helpers', () => {
    expect(pageRoute({ sid: SID, editor: true, launched: new Set(), terminal: true })).toBe('copy-editor');
    expect(pageRoute({ sid: SID, editor: false, launched, terminal: true })).toBe('copy-local');
    expect(pageRoute({ sid: 'demo-ada', editor: true, launched, terminal: false })).toBe('copy-local');
  });

  it('labels each', () => {
    expect(routeLabel('send')).toBe('Enter: send to terminal');
    expect(routeLabel('copy-editor')).toBe('Enter: copy (not launched from Bullpen)');
    expect(routeLabel('copy-local')).toBe('Enter: copy to clipboard');
  });
});
