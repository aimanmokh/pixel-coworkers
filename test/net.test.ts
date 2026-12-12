import { describe, expect, it } from 'vitest';
import { afterClose } from '../src/web/net';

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
