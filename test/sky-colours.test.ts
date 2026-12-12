import { describe, expect, it } from 'vitest';
import { skyColoursAt, skyRamp } from '../src/web/sky-colours';

describe('sky colours', () => {
  it('uses the colour judge ramps at noon and midnight', () => {
    expect(skyColoursAt(12)).toEqual({ top: '#6fa8d6', low: '#a9cfe8', horizon: '#e4eef2' });
    expect(skyColoursAt(0)).toEqual({ top: '#0f1230', low: '#2b2a55', horizon: '#5a3f6a' });
    expect(skyColoursAt(23)).toEqual(skyColoursAt(0));
  });

  it('steps from the top colour to the horizon glow', () => {
    const ramp = skyRamp(skyColoursAt(0), 8);
    expect(ramp).toHaveLength(8);
    expect(ramp[0]).toBe('#0f1230');
    expect(ramp[7]).toBe('#5a3f6a');
    expect(new Set(ramp).size).toBe(8);
  });
});
