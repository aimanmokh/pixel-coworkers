import { describe, expect, it } from 'vitest';
import type { Act } from '../src/core/director';
import { statusText, type StatusSource } from '../src/web/status-text';

function who(over: Partial<{ act: Act | null; heading: StatusSource['headingTo'] extends () => infer R ? R : never; walking: boolean; line: null }> = {}): StatusSource {
  return {
    act: () => over.act ?? null,
    isAway: () => false,
    isSubagent: () => false,
    isAsleep: () => false,
    isAtCoffee: () => false,
    headingTo: () => over.heading ?? null,
    inLineFor: () => null,
    isWalking: () => over.walking ?? false,
  };
}

describe('the status line matches the body (PPL-08)', () => {
  it('names the place and the work while walking there', () => {
    expect(statusText(who({ act: 'design', heading: 'desk', walking: true }), false)).toBe('→ desk (designing)');
  });

  it('shows the work verb only once there', () => {
    expect(statusText(who({ act: 'design' }), false)).toBe('designing');
  });

  it('never claims the work while the body is still walking elsewhere', () => {
    expect(statusText(who({ act: 'design', walking: true }), false)).toBe('on the way (designing)');
  });

  it('needs-you wins over everything', () => {
    expect(statusText(who({ act: 'design', heading: 'desk', walking: true }), true)).toBe('needs you');
  });
});
