import type { Face } from '../core/mood';

/**
 * Tiny pixel faces for an 8x8 head (front and side views). Feature rows:
 * brows y-18, eyes y-17/-16, mouth y-15/-14. Coordinates are relative to
 * the feet, like every other body part.
 */

export type FacePart = readonly [x: number, y: number, w: number, h: number, color: string];

const INK = '#1b1622';
const CHEEK = '#e98f8f';
const LID = 'rgba(80,40,40,0.55)';

export function frontFace(face: Face, blink: boolean, y: number): FacePart[] {
  const eye = (h: number, top = -17): FacePart[] => [
    [-2, top + y, 1, h, INK],
    [1, top + y, 1, h, INK],
  ];
  const open = blink ? 1 : 2;
  switch (face) {
    case 'focused':
      return [...eye(1), [-3, -18 + y, 2, 1, INK], [1, -18 + y, 2, 1, INK], [-1, -15 + y, 2, 1, INK]];
    case 'happy':
      return [
        [-2, -17 + y, 1, 1, INK],
        [1, -17 + y, 1, 1, INK],
        [-2, -15 + y, 1, 1, INK],
        [1, -15 + y, 1, 1, INK],
        [-1, -14 + y, 2, 1, INK],
        [-3, -15 + y, 1, 1, CHEEK],
        [2, -15 + y, 1, 1, CHEEK],
      ];
    case 'frustrated':
      return [
        ...eye(1, -16),
        [-3, -18 + y, 1, 1, INK],
        [-2, -17 + y, 1, 1, INK],
        [2, -18 + y, 1, 1, INK],
        [1, -17 + y, 1, 1, INK],
        [-1, -15 + y, 2, 1, INK],
        [-2, -14 + y, 1, 1, INK],
        [1, -14 + y, 1, 1, INK],
      ];
    case 'surprised':
      return [...eye(2, -18), [-3, -19 + y, 2, 1, INK], [1, -19 + y, 2, 1, INK], [-1, -15 + y, 2, 2, INK]];
    case 'tired':
      return [...eye(1, -16), [-2, -17 + y, 1, 1, LID], [1, -17 + y, 1, 1, LID], [0, -14 + y, 1, 1, INK]];
    case 'thinking':
      return [[-2, -18 + y, 1, 1, INK], [1, -18 + y, 1, 1, INK], [1, -19 + y, 2, 1, INK], [0, -15 + y, 1, 1, INK]];
    case 'worried':
      return [
        ...eye(2),
        [-3, -18 + y, 1, 1, INK],
        [-2, -19 + y, 1, 1, INK],
        [1, -19 + y, 1, 1, INK],
        [2, -18 + y, 1, 1, INK],
        [-1, -14 + y, 1, 1, INK],
        [0, -15 + y, 1, 1, INK],
      ];
    case 'yawn':
      return [[-2, -17 + y, 1, 1, INK], [1, -17 + y, 1, 1, INK], [-1, -15 + y, 2, 2, INK]];
    default:
      return eye(open);
  }
}

/** Side view: one eye at x=2 and a mouth pixel at the front of the face. */
export function sideFace(face: Face, blink: boolean, y: number): FacePart[] {
  const eyeTop = face === 'surprised' ? -18 : face === 'thinking' ? -18 : face === 'tired' || face === 'frustrated' ? -16 : -17;
  const eyeH = blink || face === 'focused' || face === 'tired' || face === 'happy' ? 1 : 2;
  const parts: FacePart[] = [[2, eyeTop + y, 1, eyeH, INK]];
  if (face === 'happy') parts.push([3, -15 + y, 1, 1, INK], [2, -14 + y, 1, 1, INK]);
  if (face === 'frustrated') parts.push([2, -15 + y, 2, 1, INK], [1, -18 + y, 2, 1, INK]);
  if (face === 'surprised' || face === 'yawn') parts.push([2, -15 + y, 2, 2, INK]);
  if (face === 'focused') parts.push([1, -18 + y, 2, 1, INK]);
  return parts;
}
