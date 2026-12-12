import { describe, expect, it } from 'vitest';
import { bodyName } from '../src/web/iso-person';
import type { Pose } from '../src/web/person';

const pose = (p: Partial<Pose>): Pose => ({ dir: 'down', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, ...p });

describe('which body a person shows', () => {
  it('sleeps slumped at the desk when asleep in a chair', () => {
    expect(bodyName(pose({ seated: true, headDown: true }), 'se')).toBe('iso-person-sit-sleep-se');
  });
  it('sits normally while asking (the raised hand is drawn on top), and talks only when cheering', () => {
    expect(bodyName(pose({ seated: true, arms: 'raise' }), 'se')).toBe('iso-person-sit-idle-se');
    expect(bodyName(pose({ seated: true, arms: 'cheer' }), 'se')).toBe('iso-person-sit-talk-se');
  });
  it('types at the desk facing the monitor', () => {
    expect(bodyName(pose({ seated: true, arms: 'type', dir: 'up' }), 'ne')).toBe('iso-person-sit-type-ne');
  });
});
