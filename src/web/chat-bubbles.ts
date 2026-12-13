import type { Bubble } from './character';
import { bubbleMode } from './overlay';
import type { ChatBubbles } from './scene-time';

/**
 * The "Chat bubbles" setting (Scene popover): which speakers get a full bubble and how the layout
 * makes room for them. Always (the default) shows everyone in full at every zoom, falling back to
 * a shorter bubble that scrolls its text, and to a chip only for the overflow; Auto is the
 * zoom-based behaviour; Important only keeps full bubbles for leads, people waiting on you and
 * whoever you point at. The followed person gets a full bubble in every mode.
 */

/** What the mode needs to know about a speaker. */
export interface Talker {
  readonly kind: Bubble['kind'];
  /** Hovered on the floor or in the roster. */
  readonly focused: boolean;
  /** The camera follows them. */
  readonly followed: boolean;
  /** A session lead (or you, at the boss desk), not a helper. */
  readonly lead: boolean;
  /** Waiting on you. */
  readonly waiting: boolean;
}

export interface LayoutRules {
  /** Ordinary bubbles shown at once. */
  readonly cap: number;
  /** Ordinary bubbles per room ("+N" for the rest); undefined: no room limit. */
  readonly perGroup: number | undefined;
  /** Fall back to a shorter, scrolling bubble before a chip (text is never cut). */
  readonly compact: boolean;
  /** Also try spots beside the head (with a leader line) when the column above it is full. */
  readonly wide: boolean;
  /** Opacity of the other bubbles while someone waits on you: faint in Auto, still readable when everyone talks. */
  readonly dimmed: number;
}

const AUTO_RULES: LayoutRules = { cap: 3, perGroup: 1, compact: true, wide: false, dimmed: 0.45 };
const OPEN_RULES: LayoutRules = { cap: Infinity, perGroup: undefined, compact: true, wide: true, dimmed: 0.8 };

/** Full bubble or chip for one speaker, by the mode and the zoom (CSS px per world px). */
export function bubbleShape(mode: ChatBubbles, cssScale: number, t: Talker): 'full' | 'dot' {
  if (t.followed || mode === 'always') return 'full';
  if (mode === 'auto') return bubbleMode(cssScale, t.kind, t.focused);
  return t.lead || t.waiting || t.focused || t.kind === 'ask' ? 'full' : 'dot';
}

export function layoutRules(mode: ChatBubbles): LayoutRules {
  return mode === 'auto' ? AUTO_RULES : OPEN_RULES;
}
