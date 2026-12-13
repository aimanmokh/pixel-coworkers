import { pieceAt } from '../../core/editor/ops';
import { planPoint, snapTile } from '../../core/editor/snap';
import type { PlanTransform } from '../../core/layout-doc/orient';
import type { LayoutDoc } from '../../core/layout-doc/types';
import { pickTile, type LayoutProjection } from '../layout-projection';
import type { ToolPointer } from './api';

/**
 * The pointer pipeline (docs/EDITOR.md, "Shared interfaces"): a canvas pixel becomes a fractional
 * WORLD tile through the view's projection, then a PLAN position through the draft's transform, so
 * tools work in the plan frame whatever way the building is turned. Picking looks a little below
 * the pointer too, because tall sprites stand above their tiles.
 */

export interface PointerKeys {
  readonly button: number;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

export function toolPointer(projection: LayoutProjection, doc: LayoutDoc, t: PlanTransform, px: number, py: number, keys: PointerKeys): ToolPointer {
  const [wx, wy] = projection.tileAt(px, py);
  const at = planPoint(t, wx, wy);
  const picked = pickTile(projection, px, py, (x, y) => pieceAt(doc, t.toPlan({ x, y })) !== null).piece;
  return {
    tile: snapTile(at),
    at,
    piece: picked ? pieceAt(doc, t.toPlan(picked)) : null,
    button: keys.button,
    shift: keys.shiftKey,
    alt: keys.altKey,
    mod: keys.ctrlKey || keys.metaKey,
  };
}
