import type { SpriteSet } from './format';
import { chibiBody, type ChibiAnim, type ChibiBody } from './chibi-proto/body';
import { CHIBI_LAYERS } from './chibi-proto/layers';
import type { Build, View } from './chibi-proto/kit';
import { PERSON_PALETTE } from './people/palette';

/**
 * CHIBI PROTOTYPE (for approval, docs/CHIBI.md). Not registered in the game.
 *
 * Cute chibi people, ~2.2 heads tall: a 14x12 head on a small round body, 28 px standing in a 24x32
 * frame, anchor (12, 31) = the floor between the feet. Same layered system and recolour keys as the
 * production library (S s H h T t P p B J j A Y Z), same se / ne views (mirrored for sw / nw).
 * Bodies are bald and faceless; hair, tops, accessories and faces are layers placed with the
 * per-frame anchors exported here as CHIBI_ANCHORS (head-box top-left, neck point, hip point).
 *
 * Contents: average build idle (4f), walk (8f), sit (2f), sit-type (4f); slim and broad idle;
 * hair short / long / tudung; tops tee / hoodie; lanyard and cap; a face sheet.
 * Preview: npx tsx scripts/chibi-sheet.ts (docs/art/chibi-proto.png).
 */

const VIEWS: readonly View[] = ['se', 'ne'];
const BODIES: readonly (readonly [Build, ChibiAnim])[] = [
  ['average', 'idle'],
  ['average', 'walk'],
  ['average', 'sit'],
  ['average', 'sit-type'],
  ['slim', 'idle'],
  ['broad', 'idle'],
];

const bodies: readonly ChibiBody[] = BODIES.flatMap(([b, a]) => VIEWS.map((v) => chibiBody(b, a, v)));

/** Per body sprite: head-box top-left, neck point and hip point for every frame. */
export const CHIBI_ANCHORS: ReadonlyMap<string, Omit<ChibiBody, 'sprite'>> = new Map(
  bodies.map((b) => [b.sprite.name, { head: b.head, neck: b.neck, hip: b.hip }] as const),
);

export const CHIBI_PROTO: SpriteSet = {
  title: 'Chibi people prototype (for approval)',
  palette: PERSON_PALETTE,
  sprites: [...bodies.map((b) => b.sprite), ...CHIBI_LAYERS],
};
