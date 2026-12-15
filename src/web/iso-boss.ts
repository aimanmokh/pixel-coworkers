import { TILE } from '../core/office';
import type { Tile } from '../core/path';
import type { BossView } from './boss-session';
import { drawIsoPerson } from './iso-person';
import { isoPoint, projectWorld } from './iso-proj';
import { drawFeetShadow } from './iso-shadows';
import type { Walker } from './outdoor-items';
import { BOSS_PALETTE } from './person';
import { bossDress } from './people/boss-look';

/**
 * The boss on foot in the iso scene (Walk as Boss): the figure with its walk cycle, a marker where
 * a click sent them, and the small "E: …" prompt over their head.
 */

const MARKER = '#f2c14e';

export function bossWalkItems(v: BossView, now: number): Walker[] {
  const tx = v.x / TILE;
  const ty = (v.y - 6) / TILE;
  const figure = { sid: 'boss', ...bossDress(), palette: BOSS_PALETTE, x: v.x, y: v.y };
  const body: Walker = {
    at: [tx, ty],
    depth: tx + ty,
    box: [tx - 0.45, ty - 0.45, tx + 0.45, ty + 0.45],
    draw: (g) => {
      if (!v.pose.seated) drawFeetShadow(g, ...projectWorld(v.x, v.y));
      drawIsoPerson(g, figure, v.pose, now, () => undefined);
    },
  };
  return [...(v.goal ? [markerItem(v.goal, now)] : []), body];
}

/** A pulsing diamond on the tile a click sent the boss to. */
function markerItem(t: Tile, now: number): Walker {
  const inset = 0.2 + 0.08 * Math.sin(now / 160);
  const corners = [isoPoint(t.x + inset, t.y + inset), isoPoint(t.x + 1 - inset, t.y + inset), isoPoint(t.x + 1 - inset, t.y + 1 - inset), isoPoint(t.x + inset, t.y + 1 - inset)];
  return {
    at: [t.x + 0.5, t.y + 0.5],
    flat: true,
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

