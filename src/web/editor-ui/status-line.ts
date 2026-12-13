import type { LayoutDoc } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';
import { withArticle } from '../../core/layout-check';
import { boundsOf } from '../../core/layout-doc/orient';
import { PIECES, type PieceKind } from '../../core/pieces';
import { el, kbd } from './dom';
import { TOOL_KEYS, type EditorTool } from './shortcuts';
import { TOOLS } from './toolbar';

/**
 * The status line along the bottom of the stage: the tool and what it does (or the piece being
 * placed), the tile under the pointer and its room, and the editor's latest message, which fades
 * after a few seconds. Only the message is announced to screen readers.
 */

export interface StatusState {
  readonly tool: string;
  readonly armed: PieceKind | null;
  readonly cursor: Tile | null;
  readonly doc: LayoutDoc;
  readonly message: { readonly text: string; readonly at: number } | null;
  readonly now: number;
}

const MESSAGE_MS = 6000;
const MESSAGE_MAX_MS = 15000;
/** Extra time per character, so a long message can be read before it fades. */
const MS_PER_CHAR = 50;
/** How far past the building the pointer still gets coordinates (room to drag the building out). */
const NEAR_TILES = 8;

/** How long a message stays: six seconds, more for a long one, at most fifteen. */
export function messageMs(text: string): number {
  return Math.min(MESSAGE_MAX_MS, Math.max(MESSAGE_MS, text.length * MS_PER_CHAR));
}

/** The short hint while a piece is armed (the editor's message says how to place it). */
export function placingHint(label: string): string {
  return `Placing ${withArticle(label.toLowerCase())}`;
}

/** "x 5 · y 20 · Lobby" for a tile on or near the plan; nothing far outside it. */
export function whereText(doc: LayoutDoc, t: Tile): string {
  const b = boundsOf(doc.footprint);
  const near = t.x >= b.x0 - NEAR_TILES && t.x <= b.x1 + NEAR_TILES && t.y >= b.y0 - NEAR_TILES && t.y <= b.y1 + NEAR_TILES;
  if (!near) return '';
  const room = roomAt(doc, t);
  return `x ${t.x} · y ${t.y}${room ? ` · ${room}` : ''}`;
}

function roomAt(doc: LayoutDoc, t: Tile): string | null {
  return doc.rooms.find((r) => r.rects.some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.name ?? null;
}

export class StatusLine {
  readonly node: HTMLElement;
  private readonly tool = el('span', { className: 'ed-status-tool' });
  private readonly where = el('span', { className: 'ed-status-where' });
  private readonly say = el('span', { className: 'ed-status-say', attrs: { role: 'status', 'aria-live': 'polite' } });
  private last = '';

  constructor() {
    this.node = el('footer', { className: 'ed-status' }, this.tool, this.where, this.say, el('span', { className: 'ed-status-help' }, kbd('?'), ' shortcuts'));
  }

  render(s: StatusState): void {
    const info = TOOLS.find((t) => t.id === s.tool);
    const hint = s.armed ? placingHint(PIECES[s.armed].label) : (info?.hint ?? '');
    const key = info ? TOOL_KEYS[info.id as EditorTool] : '';
    const fresh = s.message !== null && s.now - s.message.at <= messageMs(s.message.text);
    const sig = `${s.tool}|${s.armed}|${s.cursor?.x},${s.cursor?.y}|${s.message?.at}|${fresh}`;
    if (sig === this.last) return;
    this.last = sig;
    this.tool.replaceChildren(el('b', { textContent: info?.label ?? 'Pan' }), key ? kbd(key) : '', el('span', { textContent: hint }));
    this.where.textContent = s.cursor ? whereText(s.doc, s.cursor) : '';
    this.say.textContent = fresh ? s.message!.text : '';
    this.say.title = this.say.textContent;
  }
}
