import { describe, expect, it } from 'vitest';
import { backpressure } from '../src/server/server';

describe('sending to a slow client', () => {
  it('sends while the client keeps up', () => {
    expect(backpressure(0)).toBe('send');
    expect(backpressure(1024 * 1024)).toBe('send');
  });
  it('cuts a client off once it is behind, never skipping events (it reconnects and resyncs)', () => {
    expect(backpressure(5 * 1024 * 1024)).toBe('drop');
    expect(backpressure(20 * 1024 * 1024)).toBe('drop');
  });
});
