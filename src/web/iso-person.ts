import type { Palette as PersonPalette, Pose } from './person';
import { projectWorld } from './iso-proj';
import { drawLayered, type LayeredFigure } from './people/draw';
import { drawAnimePerson } from './anime-life/stage';
import type { AnimePerson } from './anime-life/person-life';
import { drawPackPerson, drawsAnime } from './people/pack-draw';

/**
 * Isometric people: a character pack when one is active (docs/SPRITE-PACKS.md), else the anime
 * people (anime-life), or with Classic chosen the layered chibi characters (src/web/people,
 * docs/CHARACTERS.md and docs/CHIBI.md). Only if a classic body is missing does the caller's top-down fallback draw.
 */

/** Anyone drawn as a person: a session, a hire, or the boss. */
export interface Figure extends LayeredFigure, Omit<AnimePerson, 'activity' | 'isTalking'> {
  readonly palette: PersonPalette;
  readonly x: number;
  readonly y: number;
  readonly badge?: string | null;
}

/** Draw a person at the iso position of their feet. Falls back to the top-down sprite sheet. */
export function drawIsoPerson(ctx: CanvasRenderingContext2D, c: Figure, p: Pose, now: number, drawFallback: (x: number, y: number) => void): void {
  const [x, y] = projectWorld(c.x, c.y);
  if (drawPackPerson(ctx, c, p, now, x, y)) return;
  if (drawsAnime()) return drawAnimePerson(ctx, c, p, now, x, y);
  if (!drawLayered(ctx, c, p, now, x, y)) drawFallback(x, y);
}
