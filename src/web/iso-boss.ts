import { TILE } from '../core/office';
import type { Tile } from '../core/path';
import type { BossView } from './boss-session';
import { drawIsoPerson } from './iso-person';
import { isoPoint, projectWorld, type Item } from './iso-proj';
import { drawFeetShadow } from './iso-shadows';
import { BOSS_PALETTE } from './person';
import { BOSS_LOOK } from './people/look';
import { ADVANCE, drawPixelText } from './pixel-font';

/**
 * The boss on foot in the iso scene (Walk as Boss): the figure with its walk cycle, a marker where
 * a click sent them, and the small "E: …" prompt over their head.
 */

const MARKER = '#f2c14e';
const PLATE = '#1c1a26';
const INK = '#f4efe1';
/** The prompt's baseline above the boss's feet (iso px): clear of the head. */
const PROMPT_LIFT = 44;
/** Drawn after the floor and the people in front of it. */
const PROMPT_DEPTH = 1000;

export function bossWalkItems(v: BossView, now: number): Item[] {
  const tx = v.x / TILE;
  const ty = (v.y - 6) / TILE;
  const figure = { sid: 'boss', look: BOSS_LOOK, palette: BOSS_PALETTE, x: v.x, y: v.y };
  const body: Item = {
    depth: tx + ty,
    box: [tx - 0.45, ty - 0.45, tx + 0.45, ty + 0.45],
    draw: (g) => {
      if (!v.pose.seated) drawFeetShadow(g, ...projectWorld(v.x, v.y));
      drawIsoPerson(g, figure, v.pose, now, () => undefined);
    },
  };
  return [...(v.goal ? [markerItem(v.goal, now)] : []), body, ...(v.prompt ? [promptItem(v, v.prompt)] : [])];
}

/** A pulsing diamond on the tile a click sent the boss to. */
function markerItem(t: Tile, now: number): Item {
  const inset = 0.2 + 0.08 * Math.sin(now / 160);
  const corners = [isoPoint(t.x + inset, t.y + inset), isoPoint(t.x + 1 - inset, t.y + inset), isoPoint(t.x + 1 - inset, t.y + 1 - inset), isoPoint(t.x + inset, t.y + 1 - inset)];
  return {
    depth: t.x + t.y - 0.5,
    draw: (g) => {
      g.save();
      g.strokeStyle = MARKER;
      g.lineWidth = 1;
      g.beginPath();
      corners.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.closePath();
      g.stroke();
      g.restore();
    },
  };
}

/** "E: see work" on a dark plate over the boss's head, in the pixel font. */
function promptItem(v: BossView, text: string): Item {
  const [fx, fy] = projectWorld(v.x, v.y);
  const w = text.length * ADVANCE + 3;
  const left = Math.round(fx - w / 2);
  const top = Math.round(fy - PROMPT_LIFT);
  return {
    depth: PROMPT_DEPTH,
    draw: (g) => {
      g.fillStyle = PLATE;
      g.fillRect(left, top, w, 11);
      g.fillStyle = MARKER;
      g.fillRect(left, top + 11, w, 1);
      drawPixelText(g, text, left + 2, top + 2, 1, INK, null);
    },
  };
}
