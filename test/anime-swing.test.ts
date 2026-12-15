import { describe, expect, it } from 'vitest';
import { NO_MOTION } from '../src/web/anime-life/engine';
import type { AnimeState } from '../src/web/anime/types';
import { lead, office, type OfficePerson, type TestOffice } from './helpers/anime-people';

const STEP_MS = 1000 / 60;
/** World pixels a second to the right of the screen. */
const PACE = 70;

/** Walk to the right of the screen frame by frame, as a coworker does. */
function walk(o: TestOffice, who: OfficePerson, ms: number): AnimeState[] {
  who.walking = true;
  const seen: AnimeState[] = [];
  for (let t = 0; t < ms; t += STEP_MS) {
    who.x += (PACE / 60) * Math.SQRT1_2;
    who.y -= (PACE / 60) * Math.SQRT1_2;
    seen.push(...o.run([who], STEP_MS));
  }
  who.walking = false;
  return seen;
}
const loose = ({ hairSway, hairLift, clothSway, dangle, lean, dip }: AnimeState): object => ({ hairSway, hairLift, clothSway, dangle, lean, dip });

describe('hair and clothes swinging in the office', () => {
  it('trail behind a walk, swing on past the stop and settle', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 300 });
    o.run([a], 500);
    const walked = walk(o, a, 2000);
    expect(walked.at(-1)!.hairSway).toBeLessThan(0);
    const after = o.run([a], 8000);
    expect(Math.max(...after.slice(0, 60).map((s) => s.hairSway ?? 0))).toBeGreaterThan(0);
    expect(after.slice(0, 60).some((s) => s.dip === 1)).toBe(true);
  });

  it('hang still for someone working at a desk', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'up', seated: true, act: 'type', arms: 'type' });
    const seen = o.run([a], 5000);
    expect(seen.every((s) => s.dip === 0 && s.lean === 0 && s.clothSway === 0)).toBe(true);
  });

  it('blow in the wind outside only', () => {
    const o = office();
    const a = lead('a', { x: 100, y: 100, dir: 'down', seated: true, act: 'type' });
    expect(o.run([a], 1500).at(-1)!.clothSway).toBe(0);
    o.wind = 1.2;
    expect(o.run([a], 1500).at(-1)!.clothSway).toBeGreaterThan(0);
  });

  it('never move with reduced motion', () => {
    const o = office(true);
    o.wind = 1.2;
    const a = lead('a', { x: 100, y: 300 });
    expect(walk(o, a, 1500).every((s) => JSON.stringify(loose(s)) === JSON.stringify(NO_MOTION))).toBe(true);
  });
});
