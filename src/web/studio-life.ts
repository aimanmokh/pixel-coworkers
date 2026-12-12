import type { FileCard } from '../core/codeboard';
import type { DiffLine } from '../core/types';

/**
 * The studio follows the design work (docs: detail pass, BRD features): the board fills as design
 * files are edited, the drawing desk sketches what is being designed, its lamp comes on, and the
 * material shelf shows the colours just added to a stylesheet.
 */

const STYLE = /\.(css|scss|sass|less|styl)$/i;
const MARKUP = /\.(html?|tsx|jsx|vue|svelte|astro)$/i;
const VECTOR = /\.(svg)$/i;
const isDesign = (name: string): boolean => STYLE.test(name) || MARKUP.test(name) || VECTOR.test(name);

/** Board frames: 0 blank, 1 sketches and notes, 2 full of diagrams. */
export function easelFrame(designing: boolean, files: readonly FileCard[]): 0 | 1 | 2 {
  if (designing) return 2;
  const edited = files.filter((f) => f.edits > 0 && isDesign(f.name)).length;
  return edited >= 3 ? 2 : edited > 0 ? 1 : 0;
}

export type Sketch = 'wire' | 'chips' | 'curve';

/** What the drawing desk shows, from the most recently edited design file (files come newest first). */
export function sketchFor(files: readonly FileCard[]): Sketch | null {
  const last = files.find((f) => f.edits > 0 && isDesign(f.name));
  if (!last) return null;
  if (STYLE.test(last.name)) return 'chips';
  return VECTOR.test(last.name) ? 'curve' : 'wire';
}

/** The drawing desk's lamp: on while someone designs, and at night while anyone is in the studio. */
export function lampOn(designing: boolean, night: boolean, studioInUse: boolean): boolean {
  return designing || (night && studioInUse);
}

const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const MAX_SWATCHES = 3;

const longHex = (h: string): string => {
  const s = h.slice(1).toLowerCase();
  return `#${s.length === 3 ? [...s].map((c) => c + c).join('') : s}`;
};

/** The newest colours added to a stylesheet, newest first, folded into the ones already on the shelf. */
export function swatchesFrom(current: readonly string[], file: string, lines: readonly DiffLine[]): string[] {
  if (!STYLE.test(file)) return [...current];
  const added = lines.filter((l) => l.sign === '+').flatMap((l) => [...l.text.matchAll(HEX)].map((m) => longHex(m[0])));
  const fresh = [...added].reverse();
  return [...new Set([...fresh, ...current])].slice(0, MAX_SWATCHES);
}
