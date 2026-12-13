import type { Insets } from './camera';

/**
 * How much of the stage the layout editor's panels cover on each side, in CSS pixels: the layout
 * bar along the top, the tool rail on the left, the inspector and catalog on the right and the
 * problems with the status line along the bottom. Nothing while the editor is closed.
 * visible-stage.ts takes them off the visible stage, which the camera frames the building in.
 */

const NONE: Insets = { l: 0, t: 0, r: 0, b: 0 };

const shown = (root: ParentNode, selector: string): DOMRect | null => {
  const node = root.querySelector<HTMLElement>(selector);
  const r = node?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? r : null;
};

export function editorInsets(stage: HTMLElement): Insets {
  const root = stage.parentElement?.querySelector<HTMLElement>('.ed-root:not([hidden])');
  if (!root) return NONE;
  const s = stage.getBoundingClientRect();
  const bar = shown(root, '.ed-bar');
  const rail = shown(root, '.ed-toolbar');
  const dock = shown(root, '.ed-dock');
  const bottom = shown(root, '.ed-bottom');
  return {
    l: Math.max(0, rail ? rail.right - s.left : 0),
    t: Math.max(0, bar ? bar.bottom - s.top : 0),
    r: Math.max(0, dock ? s.right - dock.left : 0),
    b: Math.max(0, bottom ? s.bottom - bottom.top : 0),
  };
}

