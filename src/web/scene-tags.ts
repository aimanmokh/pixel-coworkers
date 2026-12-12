import type { Box } from './bubble-layout';
import { drawPixelText, fitText, glyph, textWidth, GLYPH_H } from './pixel-font';

/**
 * Name tags by zoom (docs/JUDGE-REVIEW.md B3). Zoomed out, a person gets a small chip in their
 * agent colour with their initial; close up, their name in the pixel font with an ink outline.
 * Both carry a status dot of at least 5 px in the reserved status colour. Tags never overlap: a
 * name that finds no room becomes a chip, and a chip that finds none is left out.
 */

const INK = '#1c1a26';
const TEXT = '#f4efe1';

/** From this many screen pixels per scene pixel (CSS), names are spelled out. */
export const NAME_ZOOM = 1.5;

export type TagMode = 'dot' | 'name';

export const tagMode = (cssScale: number): TagMode => (cssScale >= NAME_ZOOM ? 'name' : 'dot');

export interface TagSpec {
  readonly x: number;
  /** Screen y just under the feet. */
  readonly y: number;
  readonly name: string;
  readonly colour: string;
  readonly status: string;
  readonly highlight: boolean;
  /** 0..1 context fill, or null. */
  readonly context: number | null;
  /** A tool has hung for a while: an hourglass beside the name (UI-F04). */
  readonly stuck?: boolean;
}

/** 5x7 hourglass. */
const HOURGLASS = ['11111', '01010', '00100', '00100', '01110', '11111', '11111'];

const hits = (a: Box, list: readonly Box[]): boolean => list.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);

function chipBox(t: TagSpec, px: number): Box {
  const w = (5 + 4) * px;
  const h = (GLYPH_H + 4) * px;
  return { x: Math.round(t.x - w / 2), y: Math.round(t.y), w, h };
}

function nameBox(t: TagSpec, px: number, label: string): Box {
  const w = (textWidth(label) + 13 + (t.stuck ? 7 : 0)) * px;
  const h = (GLYPH_H + 4) * px;
  return { x: Math.round(t.x - w / 2), y: Math.round(t.y), w, h };
}

/** The status dot: 3x3 font pixels (at least 5 screen pixels), ink ringed. */
function statusDot(ctx: CanvasRenderingContext2D, x: number, y: number, px: number, colour: string): void {
  const s = Math.max(5, 3 * px);
  ctx.fillStyle = INK;
  ctx.fillRect(x - px, y - px, s + 2 * px, s + 2 * px);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, s, s);
}

function drawChip(ctx: CanvasRenderingContext2D, t: TagSpec, b: Box, px: number): void {
  ctx.fillStyle = INK;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = t.colour;
  ctx.fillRect(b.x + px, b.y + px, b.w - 2 * px, b.h - 2 * px);
  ctx.fillStyle = INK;
  for (const [gx, gy] of glyph(t.name.charAt(0) || '?')) ctx.fillRect(b.x + (2 + gx) * px, b.y + (2 + gy) * px, px, px);
  statusDot(ctx, b.x + b.w - px, b.y - 2 * px, px, t.status);
}

function drawName(ctx: CanvasRenderingContext2D, t: TagSpec, b: Box, px: number, label: string): void {
  // A tag lies under the feet, often over the desk in front: unless highlighted, the desk shows through it.
  ctx.globalAlpha = t.highlight ? 1 : 0.78;
  ctx.fillStyle = 'rgba(28,26,38,0.88)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.colour;
  ctx.fillRect(b.x + 2 * px, b.y + 2 * px, 3 * px, GLYPH_H * px);
  drawPixelText(ctx, label, b.x + 7 * px, b.y + 2 * px, px, TEXT, INK);
  statusDot(ctx, b.x + b.w - 4 * px, b.y + 4 * px, px, t.status);
  if (t.stuck) {
    const hx = b.x + b.w - 11 * px;
    ctx.fillStyle = '#d8d2ff';
    HOURGLASS.forEach((row, gy) => [...row].forEach((bit, gx) => bit === '1' && ctx.fillRect(hx + gx * px, b.y + (2 + gy) * px, px, px)));
  }
  if (t.context === null) return;
  ctx.fillStyle = '#3a3550';
  ctx.fillRect(b.x, b.y + b.h - px, b.w, px);
  ctx.fillStyle = t.context > 0.85 ? '#ecebf2' : '#6b9ac4';
  ctx.fillRect(b.x, b.y + b.h - px, Math.max(px, Math.round(b.w * t.context)), px);
}

export interface TagView {
  readonly width: number;
  readonly height: number;
  readonly margin: number;
}

export interface PlacedTag {
  readonly tag: TagSpec;
  readonly kind: 'name' | 'chip';
  readonly box: Box;
  readonly label: string;
}

/** Pixel size of the tag font for a mode. */
export const tagPx = (mode: TagMode, dpr: number): number => Math.max(1, Math.round(dpr * (mode === 'name' ? 2 : 1)));

/**
 * Where every tag goes, without overlaps: a name (moved down a row if it hits something), else a
 * chip, else nothing. A tag the edge of the view would cut is left out (UI-05). The status dot of a
 * chip pokes 2 px above it, so the margin covers it. Pure.
 */
export function layoutTags(tags: readonly TagSpec[], mode: TagMode, dpr: number, avoid: readonly Box[], view: TagView): PlacedTag[] {
  const px = tagPx(mode, dpr);
  const inView = (b: Box): boolean => b.x >= view.margin && b.y - 3 * px >= view.margin && b.x + b.w <= view.width - view.margin && b.y + b.h <= view.height - view.margin;
  const free = (b: Box): boolean => inView(b) && !hits(b, taken);
  const taken: Box[] = [...avoid];
  const out: PlacedTag[] = [];
  const ordered = [...tags].sort((a, b) => Number(b.highlight) - Number(a.highlight));
  for (const t of ordered) {
    const label = fitText(t.name.toUpperCase(), 10);
    const named = mode === 'name' || t.highlight ? nameBox(t, px, label) : null;
    // Someone whose own tag spot is off the view is off the view: no tag at all, not a nudged one.
    if (!inView(named ?? chipBox(t, px))) continue;
    const spot = named ? [named, { ...named, y: named.y + named.h + px }].find(free) : undefined;
    const chip = chipBox(t, px);
    const placed: PlacedTag | null = spot ? { tag: t, kind: 'name', box: spot, label } : free(chip) ? { tag: t, kind: 'chip', box: chip, label } : null;
    if (!placed) continue;
    taken.push(placed.box);
    out.push(placed);
  }
  return out;
}

/** Draw every tag without overlaps; returns the boxes used, for the bubble layout to avoid. */
export function drawTags(ctx: CanvasRenderingContext2D, tags: readonly TagSpec[], mode: TagMode, dpr: number, avoid: readonly Box[], view: TagView): Box[] {
  const px = tagPx(mode, dpr);
  const placed = layoutTags(tags, mode, dpr, avoid, view);
  for (const p of placed) {
    if (p.kind === 'name') drawName(ctx, p.tag, p.box, px, p.label);
    else drawChip(ctx, p.tag, p.box, px);
  }
  return placed.map((p) => p.box);
}
