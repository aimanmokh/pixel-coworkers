import { describe, expect, it } from 'vitest';
import { afterClose, isMessage } from '../src/web/net';

describe('connection state after a close', () => {
  it('says reconnecting after a socket that was open drops', () => {
    expect(afterClose(true, 0)).toEqual({ state: 'closed', failures: 0 });
  });
  it('keeps trying quietly for a few refused attempts (a server restarting)', () => {
    expect(afterClose(false, 0)).toEqual({ state: 'closed', failures: 1 });
    expect(afterClose(false, 4)).toEqual({ state: 'closed', failures: 5 });
  });
  it('says it cannot connect once attempts keep failing before they open', () => {
    expect(afterClose(false, 5)).toEqual({ state: 'denied', failures: 6 });
  });
});

describe('which server messages the page accepts', () => {
  it('takes hello, events and saved documents, nothing else', () => {
    expect(isMessage({ type: 'hello' })).toBe(true);
    expect(isMessage({ type: 'event' })).toBe(true);
    expect(isMessage({ type: 'config', name: 'layout', doc: {} })).toBe(true);
    expect(isMessage({ type: 'config', name: 'secrets', doc: {} })).toBe(false);
    expect(isMessage({ type: 'other' })).toBe(false);
    expect(isMessage(null)).toBe(false);
  });

  it('takes a saved or deleted per-project layout, so other windows hear about saves (QA-12)', () => {
    expect(isMessage({ type: 'layout', key: 'default', doc: {} })).toBe(true);
    expect(isMessage({ type: 'layout', key: 'shop-0k3j1abcdef', doc: null })).toBe(true);
    expect(isMessage({ type: 'layout', key: '../etc', doc: {} })).toBe(false);
    expect(isMessage({ type: 'layout', key: 'default' })).toBe(false);
  });
});
