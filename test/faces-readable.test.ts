import { describe, expect, it } from 'vitest';
import { face3q, FACE_COLOURS, type Expression, type FacePixel } from '../src/web/people/faces3q';

const ALL: readonly Expression[] = ['neutral', 'focused', 'thinking', 'happy', 'worried', 'frustrated', 'surprised', 'tired', 'yawn', 'asleep', 'talking'];
const key = (p: FacePixel): string => `${p[0]},${p[1]},${p[2]}`;
/** Talking is shown with its mouth open (its other frame is the neutral smile). */
const features = (e: Expression): FacePixel[] => [...face3q(e, false, e === 'talking', 1).features];
/** Mouth: anything below the eyes except the blush. */
const mouth = (e: Expression): FacePixel[] => features(e).filter(([, y, k]) => y >= 12 && k !== 'u');

describe('faces read at 1x (pixel judge item 14)', () => {
  it('every two expressions differ in at least 2 pixels', () => {
    for (let i = 0; i < ALL.length; i++) {
      for (let j = i + 1; j < ALL.length; j++) {
        const a = new Set(features(ALL[i]!).map(key));
        const b = new Set(features(ALL[j]!).map(key));
        const diff = [...a].filter((p) => !b.has(p)).length + [...b].filter((p) => !a.has(p)).length;
        expect(diff, `${ALL[i]} vs ${ALL[j]}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('tired and asleep differ in at least 2 dark (ink) pixels, not only in skin shade', () => {
    const ink = (e: Expression): Set<string> => new Set(features(e).filter(([, , k]) => k === 'O').map(key));
    const [t, a] = [ink('tired'), ink('asleep')];
    const diff = [...t].filter((p) => !a.has(p)).length + [...a].filter((p) => !t.has(p)).length;
    expect(diff).toBeGreaterThanOrEqual(2);
  });

  it('centres every mouth between the eyes (x 10.5)', () => {
    for (const e of ALL) {
      const m = mouth(e);
      expect(m.length, e).toBeGreaterThan(0);
      const xs = m.map(([x]) => x);
      expect((Math.min(...xs) + Math.max(...xs)) / 2, e).toBe(10.5);
    }
  });

  it('draws eyes in near-black ink', () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(FACE_COLOURS.O.slice(i, i + 2), 16));
    expect(Math.max(r!, g!, b!)).toBeLessThan(64);
  });
});
