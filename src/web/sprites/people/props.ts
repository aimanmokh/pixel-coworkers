/**
 * Props held by the chibi bodies, in furni colours (paper a b c, cardboard m n p q, phone k l with
 * the code-glow screen R, mug a + coral v, paddle v w with a wood handle q). Each prop is placed
 * relative to the hand point (top-left of the 2x2 hand) of the arm that holds it.
 */
import type { Pt, Rows, Stamp } from './kit';

export interface Prop {
  readonly rows: Rows;
  /** Prop top-left relative to the hand point. */
  readonly at: Pt;
}

export const PROPS = {
  phone: { rows: ['OO', 'kO', 'RO', 'kO', 'OO'], at: [-1, -2] },
  mug: { rows: ['OOOO', 'OvvO', 'OaaO', 'OOO.'], at: [1, -1] },
  sandwich: { rows: ['OOOO', 'OnmO', 'OKKO', 'OOOO'], at: [1, -1] },
  paper: { rows: ['OOOOO', 'OaaaO', 'OcccO', 'OaaaO', 'OcccO', 'OOOOO'], at: [-1, -3] },
  paperUp: { rows: ['OOOOO', 'OaaaO', 'OcccO', 'OaaaO', 'OcccO', 'OOOOO'], at: [-1, -4] },
  folder: { rows: ['OOOOOOO', 'OaaxaaO', 'OccxccO', 'OaaxaaO', 'OOOOOOO'], at: [-3, -2] },
  folderTurn: { rows: ['...OOO.', 'OOOxaaO', 'OaaxccO', 'OccxaaO', 'OOOOOOO'], at: [-3, -2] },
  book: { rows: ['OOOOOOO', 'OaaOaaO', 'OccOccO', 'OaaOaaO', 'OvvOvvO', 'OOOOOOO'], at: [-3, -3] },
  bookTurn: { rows: ['....OO.', 'OOOOaaO', 'OaaOccO', 'OccOaaO', 'OvvOvvO', 'OOOOOOO'], at: [-3, -3] },
  box: { rows: ['OOOOOOOOOOO', 'OmmmmmmmmmO', 'OnnnnqnnnnO', 'OnnnnnnnnnO', 'OqqqqqqqqqO', 'OOOOOOOOOOO'], at: [-4, -2] },
  card: { rows: ['OOO', 'OaO', 'OEO', 'OOO'], at: [-1, -1] },
  marker: { rows: ['O', 'k', 'O'], at: [0, -2] },
  paddle: { rows: ['.OO.', 'OvvO', 'OvwO', '.OO.', '.qO.'], at: [-1, -4] },
} as const satisfies Record<string, Prop>;

export type PropName = keyof typeof PROPS;

/** A prop stamp at a hand point; mirrored props (screen-right hand) keep their art unflipped. */
export const propStamp = (name: PropName, [hx, hy]: Pt, dx = 0): Stamp => {
  const p = PROPS[name];
  return { rows: p.rows, x: hx + p.at[0] + dx, y: hy + p.at[1] };
};
