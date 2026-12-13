import { docPlan } from '../../../core/layout-doc/world';
import type { DocId, LayoutDoc } from '../../../core/layout-doc/types';
import type { Tile } from '../../../core/path';
import { isPieceKind, pieceRect, PIECES } from '../../../core/pieces';
import { rectTiles } from '../../../core/plan-derive';
import { pickTile, type LayoutProjection } from '../../layout-projection';
import { setPreviewPlan } from '../../shown-plan';
import { PIECE_MIME, type EditorView, type ToolBelt } from '../host';
import type { StubCore } from './stub-core';

/**
 * STUB (builder 4) for builder 1's pointer pipeline and overlay (src/web/editor/editor.ts): the
 * pointer turned into plan tiles, click to select (Shift adds), click to place the armed piece,
 * catalog drops, and the marks drawn over the office. Replaced at merge (only office-editor.ts
 * imports it).
 */

export interface StubViewDeps {
  readonly stage: HTMLCanvasElement;
  toCanvas(clientX: number, clientY: number): [number, number];
  readonly projection: LayoutProjection;
  isOpen(): boolean;
}

const key = (t: Tile): string => `${t.x},${t.y}`;
const LATER = 'This tool arrives with the building tools. Use Select or Furniture for now.';

function pieceTiles(doc: LayoutDoc, toWorld: (t: Tile) => Tile): Map<string, DocId> {
  const out = new Map<string, DocId>();
  for (const p of doc.furniture) for (const t of rectTiles(pieceRect(p))) out.set(key(toWorld(t)), p.id);
  return out;
}

function roomAt(doc: LayoutDoc, t: Tile): DocId | null {
  return doc.rooms.find((r) => r.rects.some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.id ?? null;
}

export interface StubView {
  readonly tools: ToolBelt;
  readonly view: EditorView;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
}

export function createStubView(core: StubCore, deps: StubViewDeps): StubView {
  const { api } = core;
  let focus: { tiles: readonly Tile[]; until: number } | null = null;
  const hit = (clientX: number, clientY: number): { tile: Tile; piece: DocId | null } => {
    const t = api.transform();
    const owners = pieceTiles(api.doc(), t.tile);
    const [px, py] = deps.toCanvas(clientX, clientY);
    const pick = pickTile(deps.projection, px, py, (x, y) => owners.has(`${x},${y}`));
    return { tile: t.toPlan(pick.tile), piece: pick.piece ? owners.get(key(pick.piece))! : null };
  };
  const down = (e: PointerEvent): void => {
    const { tile, piece } = hit(e.clientX, e.clientY);
    if (core.tool === 'furniture' && core.armed) return core.place(core.armed, tile);
    if (core.tool !== 'select' && core.tool !== 'furniture') return api.say(LATER);
    if (piece) return api.select({ pieces: [piece] }, e.shiftKey ? 'toggle' : 'replace');
    const room = roomAt(api.doc(), tile);
    api.select({ pieces: [], rooms: room ? [room] : [] }, e.shiftKey && room ? 'toggle' : 'replace');
  };
  const { stage } = deps;
  stage.addEventListener('pointerdown', (e) => deps.isOpen() && e.button === 0 && down(e));
  stage.addEventListener('pointermove', (e) => deps.isOpen() && ((core.cursor = hit(e.clientX, e.clientY).tile), api.redraw()));
  stage.addEventListener('pointerleave', () => deps.isOpen() && ((core.cursor = null), api.redraw()));
  stage.addEventListener('dragover', (e) => deps.isOpen() && e.dataTransfer?.types.includes(PIECE_MIME) && e.preventDefault());
  stage.addEventListener('drop', (e) => {
    const kind = e.dataTransfer?.getData(PIECE_MIME);
    if (!deps.isOpen() || !kind || !isPieceKind(kind)) return;
    e.preventDefault();
    core.tool = 'furniture';
    core.place(kind, hit(e.clientX, e.clientY).tile);
  });
  const tools: ToolBelt = {
    active: () => core.tool,
    use: (id) => ((core.tool = id), id !== 'furniture' && (core.armed = null), api.redraw()),
    arm: (kind) => ((core.tool = 'furniture'), (core.armed = kind), api.say(`Click the floor to place a ${PIECES[kind].label.toLowerCase()}. Esc stops.`)),
    armed: () => core.armed,
    cursor: () => core.cursor,
    message: () => core.message,
  };
  const view: EditorView = {
    focusTiles: (tiles) => ((focus = { tiles, until: performance.now() + 1600 }), api.redraw()),
    preview: (doc) => setPreviewPlan(doc ? docPlan(doc) : null),
  };
  return { tools, view, draw: (ctx, now) => drawMarks(ctx, core, deps.projection, focus && now < focus.until ? focus.tiles : [], now) };
}

function drawMarks(ctx: CanvasRenderingContext2D, core: StubCore, proj: LayoutProjection, focus: readonly Tile[], now: number): void {
  const { api } = core;
  const t = api.transform();
  const fill = (tiles: readonly Tile[], colour: string, line: string): void => {
    ctx.fillStyle = colour;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (const p of tiles) {
      const w = t.tile(p);
      ctx.beginPath();
      proj.tilePolygon(w.x, w.y, 1, 1).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  const doc = api.doc();
  const sel = api.selection();
  const bad = new Set(api.issues().filter((i) => i.severity === 'error').flatMap((i) => (i.piece ? [i.piece] : [])));
  for (const r of doc.rooms.filter((q) => sel.rooms.has(q.id))) fill(r.rects.flatMap(rectTiles), 'rgba(255, 178, 36, 0.16)', 'rgba(255, 178, 36, 0.5)');
  for (const p of doc.furniture.filter((q) => sel.pieces.has(q.id))) {
    fill(rectTiles(pieceRect(p)), bad.has(p.id) ? 'rgba(229, 72, 77, 0.5)' : 'rgba(60, 207, 122, 0.42)', bad.has(p.id) ? '#e5484d' : '#3ccf7a');
  }
  const pulse = 0.35 + 0.25 * Math.sin(now / 160);
  fill(api.issues().flatMap((i) => i.tiles), `rgba(229, 72, 77, ${pulse * 0.6})`, 'rgba(229, 72, 77, 0.7)');
  fill(focus, `rgba(255, 178, 36, ${pulse})`, '#ffb224');
  if (core.cursor && core.armed) {
    const [w, h] = PIECES[core.armed].sizes[0]!;
    fill(rectTiles({ x: core.cursor.x - Math.floor((w - 1) / 2), y: core.cursor.y - Math.floor((h - 1) / 2), w, h }), 'rgba(255, 178, 36, 0.35)', '#ffb224');
  } else if (core.cursor) fill([core.cursor], 'rgba(243, 234, 216, 0.12)', 'rgba(243, 234, 216, 0.6)');
}
