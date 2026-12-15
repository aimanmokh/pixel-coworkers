import { drawBody, type BodyLayers, type Reach } from './body';
import { leanOf } from './body-view';
import { drawHead, type HeadLayers } from './head';
import { coloursOf, OUTLINE, type LookColours } from './palette';
import { ORIGIN, PixelGrid, radians, rnd } from './pixels';
import { ANIME_H, ANIME_W, type AnimeLook, type AnimeState } from './types';

/**
 * One anime person as whole pixels: a pure function of the look and the state. The head and the
 * body are separate layers, so the canvas side can keep each and only stack them again.
 */

/** Below this frame row a leaning head stays behind the body. */
const SHOULDER_ROW = 16 + ORIGIN;
const TURN_MAX = 85;

/** Rows everyone's upper body is down: women stand a row shorter, and each step lifts by one. */
export function bobOf(look: AnimeLook, state: AnimeState): number {
  const step = state.phase !== null && Math.abs(Math.cos(state.phase * 2 * Math.PI)) > 0.7 ? -1 : 0;
  return step + (look.sex === 'f' ? 1 : 0);
}

const headAngle = (state: AnimeState): number => radians(state.body) + radians(Math.max(-TURN_MAX, Math.min(TURN_MAX, state.turn)));

export function headLayers(look: AnimeLook, state: AnimeState): HeadLayers {
  return drawHead(look, {
    angle: headAngle(state),
    glance: state.glance,
    blink: state.blink,
    mood: state.mood,
    mouth: state.mouth,
    drop: bobOf(look, state) + state.nod,
    swing: state.phase === null ? 0 : state.phase * 2 * Math.PI,
    hairSway: state.hairSway ?? 0,
    hairLift: state.hairLift ?? 0,
    clothSway: state.clothSway ?? 0,
  });
}

export function bodyLayers(look: AnimeLook, state: AnimeState): BodyLayers {
  const dip = state.dip ?? 0;
  return drawBody(look, {
    angle: radians(state.body),
    headAngle: headAngle(state),
    pose: state.pose,
    phase: state.phase,
    tick: state.tick,
    bob: bobOf(look, state) + dip,
    clothSway: state.clothSway ?? 0,
    dangle: state.dangle ?? 0,
    sway: state.lean ?? 0,
    dip,
  });
}

/** How far the head sits from its usual place: forward and down in a bow, with the shoulders on a start or landing. */
export function headShift(state: AnimeState): readonly [dx: number, dy: number] {
  const lean = leanOf(state.pose);
  const dip = state.dip ?? 0;
  return lean ? [rnd(lean.reach * 1.25 * Math.sin(radians(state.body))), lean.drop + 1 + dip] : [state.lean ?? 0, dip];
}

function copyOver(out: Uint32Array, src: Uint32Array): void {
  for (let i = 0; i < out.length; i++) if (src[i] !== 0) out[i] = src[i]!;
}

/** The head over the body, leaning: each row slides a little more toward the top. */
function leaningHead(out: Uint32Array, head: HeadLayers, tilt: number): void {
  for (let y = 0; y < ANIME_H; y++) {
    const dx = rnd((14 + ORIGIN - y) * 0.11 * tilt);
    for (let x = Math.max(0, -dx); x < ANIME_W && x + dx < ANIME_W; x++) {
      const i = y * ANIME_W + x;
      const colour = head.front.data[i] || head.behind.data[i]!;
      if (colour !== 0 && !(y > SHOULDER_ROW && out[i + dx] !== 0)) out[i + dx] = colour;
    }
  }
}

function shifted(src: PixelGrid, dx: number, dy: number): PixelGrid {
  const out = new PixelGrid();
  for (let y = 0; y < ANIME_H; y++) {
    for (let x = 0; x < ANIME_W; x++) {
      const colour = src.data[y * ANIME_W + x]!;
      if (colour !== 0) out.px(x - ORIGIN + dx, y - ORIGIN + dy, colour);
    }
  }
  return out;
}

/** Collars lie on the body and the neck, but under hair, a beard or a scarf. */
function collarOver(out: Uint32Array, body: BodyLayers, skin: LookColours['skin']): void {
  const collar = body.collar!.data;
  for (let i = 0; i < out.length; i++) {
    if (collar[i] === 0) continue;
    const covered = out[i] !== body.under.data[i];
    if (!covered || skin.includes(out[i]!)) out[i] = collar[i]!;
  }
}

const REACH_MAX = 7;
/** Fill the gap between a raised arm and the shoulder; no body in reach, no shoulder. */
function reachOver(grid: PixelGrid, { from, toward, row, upper, lower }: Reach): void {
  for (const [y, colour] of [[row, upper], [row + 1, lower]] as const) {
    let wide = 0;
    while (wide < REACH_MAX && grid.index(from + wide * toward, y) >= 0 && grid.at(from + wide * toward, y) === 0) wide++;
    for (let i = 0; wide < REACH_MAX && i < wide; i++) grid.px(from + i * toward, y, colour);
  }
}

/** Stack the layers: hair hanging behind, the body, the head, then raised arms and things held up. */
export function stackLayers(body: BodyLayers, head: HeadLayers, state: AnimeState, skin: LookColours['skin']): PixelGrid {
  const grid = new PixelGrid();
  const out = grid.data;
  const [dx, dy] = headShift(state);
  const placed = dx === 0 && dy === 0 ? head : { front: shifted(head.front, dx, dy), behind: shifted(head.behind, dx, dy) };
  const bentAway = leanOf(state.pose) !== null && Math.cos(radians(state.body)) < -0.2;
  if (bentAway) {
    copyOver(out, placed.behind.data);
    copyOver(out, placed.front.data);
    copyOver(out, body.under.data);
  } else if (state.tilt !== 0) {
    copyOver(out, body.under.data);
    leaningHead(out, placed, state.tilt);
  } else {
    copyOver(out, placed.behind.data);
    copyOver(out, body.under.data);
    copyOver(out, placed.front.data);
  }
  if (body.collar) collarOver(out, body, skin);
  for (const r of body.reaches) reachOver(grid, r);
  copyOver(out, body.over.data);
  return grid;
}

/** A person without the outline, at exactly the given angles. */
export function renderAnime(look: AnimeLook, state: AnimeState): PixelGrid {
  return stackLayers(bodyLayers(look, state), headLayers(look, state), state, coloursOf(look).skin);
}

/** The dark line round everything, filling empty pixels beside painted ones. */
export function outlined(src: PixelGrid, ink: number = OUTLINE): PixelGrid {
  const out = new PixelGrid();
  const s = src.data;
  for (let y = 0, i = 0; y < ANIME_H; y++) {
    for (let x = 0; x < ANIME_W; x++, i++) {
      if (s[i] !== 0) out.data[i] = s[i]!;
      else if ((x + 1 < ANIME_W && s[i + 1]) || (x > 0 && s[i - 1]) || (y + 1 < ANIME_H && s[i + ANIME_W]) || (y > 0 && s[i - ANIME_W])) out.data[i] = ink;
    }
  }
  return out;
}
