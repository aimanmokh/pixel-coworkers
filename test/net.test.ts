import { describe, expect, it } from 'vitest';
import { afterClose } from '../src/web/net';

describe('connection state after a close', () => {
  it('says reconnecting after a socket that was open drops', () => {
    expect(afterClose(true, 0)).toEqual({ state: 'closed', failures: 0 });
  });
  it('keeps trying quietly for a couple of refused attempts', () => {
    expect(afterClose(false, 0)).toEqual({ state: 'closed', failures: 1 });
    expect(afterClose(false, 1)).toEqual({ state: 'closed', failures: 2 });
  });
  it('says denied once attempts keep failing before they open (a restarted server has a new token)', () => {
    expect(afterClose(false, 2)).toEqual({ state: 'denied', failures: 3 });
  });
});
