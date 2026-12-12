import type { Palette as PersonPalette, Pose } from './person';
import { projectWorld } from './iso-proj';
import { drawLayered, type LayeredFigure } from './people/draw';
import { drawPackPerson } from './people/pack-draw';

/**
 * Isometric people: the layered chibi characters (src/web/people, docs/CHARACTERS.md and
 * docs/CHIBI.md) draw everyone, unless a character pack is active (docs/SPRITE-PACKS.md). Only if a
 * body is missing does the caller's top-down fallback draw.
 */

/** Anyone drawn as a person: a session, a hire, or the boss. */
export interface Figure extends LayeredFigure {
  readonly palette: PersonPalette;
  readonly x: number;
  readonly y: number;
  readonly badge?: string | null;
}

/** Draw a person at the iso position of their feet. Falls back to the top-down sprite sheet. */
export function drawIsoPerson(ctx: CanvasRenderingContext2D, c: Figure, p: Pose, now: number, drawFallback: (x: number, y: number) => void): void {
  const [x, y] = projectWorld(c.x, c.y);
  if (drawPackPerson(ctx, c, p, now, x, y)) return;
  if (!drawLayered(ctx, c, p, now, x, y)) drawFallback(x, y);
}
