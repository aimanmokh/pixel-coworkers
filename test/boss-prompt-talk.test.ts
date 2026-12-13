import { describe, expect, it } from 'vitest';
import { quietWhileTalking } from '../src/web/boss-prompt';

const view = { x: 1, y: 2, pose: 'stand', goal: null, prompt: 'E: talk · Q: see work' } as const;

describe('the boss prompt while the talk box is open', () => {
  it('goes away, since the box already says what E did', () => {
    expect(quietWhileTalking(view, true)?.prompt).toBeNull();
    expect(quietWhileTalking(view, true)?.x).toBe(1);
  });
  it('stays otherwise', () => {
    expect(quietWhileTalking(view, false)).toBe(view);
    expect(quietWhileTalking(null, true)).toBeNull();
  });
});
