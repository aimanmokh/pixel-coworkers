import type { SpriteSet } from './format';
import { body2, type Chibi2Anim, type Chibi2Body } from './chibi2-proto/body';
import { CHIBI2_HEAD_LAYERS } from './chibi2-proto/hair';
import { CHIBI2_PALETTE, type View } from './chibi2-proto/kit';
import { CHIBI2_TOPS } from './chibi2-proto/tops';

/**
 * CHIBI V2 PROTOTYPE for the 2x world (for approval, docs/CHIBI2.md). Not registered in the game.
 *
 * Anime-style chibi people: a 28x26 head, about 1.75 heads tall, ~52 px standing in a 48x56 frame
 * with the anchor at (24, 55), the floor between the feet. Tall coloured anime eyes, hair with a
 * shine band, pointed bangs and side locks, three-tone cel shading and a bold ink outline. Same
 * layered system as the live library: body, tops, hair / headwear / glasses, and code-drawn faces
 * (FACES2 in chibi2-proto/head.ts).
 *
 * Contents: average build idle (4f), walk (8f), sit (2f), sit-type (4f) in se and ne; hair short,
 * short-flat (under a cap), curly, long, bun, buzz, tudung; cap and glasses; tee, hoodie, shirt.
 * Preview: npx tsx scripts/chibi2-sheet.ts (docs/art/chibi2-proto.png and .gif).
 */

const ANIMS: readonly Chibi2Anim[] = ['idle', 'walk', 'sit', 'sit-type'];
const VIEWS: readonly View[] = ['se', 'ne'];
const bodies: readonly Chibi2Body[] = ANIMS.flatMap((a) => VIEWS.map((v) => body2(a, v)));

/** Per body sprite: head-box top-left, neck point and hip point for every frame. */
export const CHIBI2_ANCHORS: ReadonlyMap<string, Omit<Chibi2Body, 'sprites' | 'name'>> = new Map(
  bodies.map((b) => [b.name, { head: b.head, neck: b.neck, hip: b.hip }] as const),
);

export const CHIBI2_PROTO: SpriteSet = {
  title: 'Chibi v2 people prototype (for approval)',
  palette: CHIBI2_PALETTE,
  sprites: [...bodies.flatMap((b) => b.sprites), ...CHIBI2_TOPS, ...CHIBI2_HEAD_LAYERS],
};
