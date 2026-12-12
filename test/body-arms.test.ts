import { describe, expect, it } from 'vitest';
import { bodyArms, type ArmsState } from '../src/web/character-hands';

const base: ArmsState = { walking: false, act: null, carry: null, sipping: false, waiting: false, use: null, atCoffee: false, seated: false };

describe('bodyArms', () => {
  it('swings while walking, carrying what the errand gives them', () => {
    expect(bodyArms({ ...base, walking: true })).toBe('swing');
    expect(bodyArms({ ...base, walking: true, carry: 'hold' })).toBe('hold');
    expect(bodyArms({ ...base, walking: true, act: 'archive' })).toBe('box');
    expect(bodyArms({ ...base, walking: true, sipping: true })).toBe('cup');
  });

  it('raises a hand when waiting on you, before anything else', () => {
    expect(bodyArms({ ...base, waiting: true, use: 'phone', act: 'type' })).toBe('raise');
  });

  it('types at the desk, thinks with hands down when seated', () => {
    expect(bodyArms({ ...base, act: 'type', seated: true })).toBe('type');
    expect(bodyArms({ ...base, act: 'think', seated: true })).toBe('down');
    expect(bodyArms({ ...base, atCoffee: true })).toBe('cup');
  });
});
