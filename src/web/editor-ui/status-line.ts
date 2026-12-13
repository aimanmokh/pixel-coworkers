import type { LayoutDoc } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';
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
    const hint = s.armed ? `Placing a ${PIECES[s.armed].label.toLowerCase()}: click the floor. R rotates, Esc stops.` : (info?.hint ?? '');
    const key = info ? TOOL_KEYS[info.id as EditorTool] : '';
    const sig = `${s.tool}|${s.armed}|${s.cursor?.x},${s.cursor?.y}|${s.message?.at}|${s.message && s.now - s.message.at > MESSAGE_MS}`;
    if (sig === this.last) return;
    this.last = sig;
    this.tool.replaceChildren(el('b', { textContent: info?.label ?? 'Pan' }), key ? kbd(key) : '', el('span', { textContent: hint }));
    const room = s.cursor ? roomAt(s.doc, s.cursor) : null;
    this.where.textContent = s.cursor ? `x ${s.cursor.x} · y ${s.cursor.y}${room ? ` · ${room}` : ''}` : '';
    const fresh = s.message !== null && s.now - s.message.at <= MESSAGE_MS;
    this.say.textContent = fresh ? s.message!.text : '';
  }
}
