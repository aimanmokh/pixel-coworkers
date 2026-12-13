import { canRedo, canUndo, editCommand, execute, newHistory, redo, seal, undo, type Command, type History } from '../../../core/layout-doc/history';
import { addRotation, planTransform } from '../../../core/layout-doc/orient';
import { setOrientation } from '../../../core/layout-doc/turn';
import { checkDoc, type DocIssue } from '../../../core/layout-doc/validate';
import { streetEdge } from '../../../core/layout-doc/world';
import type { DocId, LayoutDoc, PieceDoc, Rotation } from '../../../core/layout-doc/types';
import type { Tile } from '../../../core/path';
import { pieceRect, PIECES, type PieceKind } from '../../../core/pieces';
import type { EditorApi, Selection, ToolId } from '../../editor/api';
import type { Clipboard, DocOps, EditHistory } from '../host';

/**
 * STUB (builder 4) for builder 1's editor core (src/web/editor/editor.ts and src/core/editor/ops.ts):
 * an EditorApi over the layout-doc history, debounced validation, and the clipboard, selection and
 * inspector commands as plain editCommands. Just enough to build and demo the chrome on; the real
 * core replaces this file at merge (only office-editor.ts imports it).
 */

const EMPTY: Selection = { pieces: new Set(), rooms: new Set() };
const CHECK_MS = 120;

export interface StubCore {
  readonly api: EditorApi;
  readonly history: EditHistory;
  readonly clipboard: Clipboard;
  readonly ops: DocOps;
  tool: ToolId;
  armed: PieceKind | null;
  cursor: Tile | null;
  message: { text: string; at: number } | null;
  /** A plain one-tile-or-more piece of `kind` centred on a plan tile, as a command. */
  place(kind: PieceKind, at: Tile): void;
}

function freshIds(doc: LayoutDoc, n: number): string[] {
  const top = Math.max(0, ...doc.furniture.map((p) => Number(/^p(\d+)$/.exec(p.id)?.[1] ?? 0)));
  return Array.from({ length: n }, (_, i) => `p${top + i + 1}`);
}

const mapPieces = (doc: LayoutDoc, ids: ReadonlySet<DocId>, f: (p: PieceDoc) => PieceDoc): LayoutDoc => ({ ...doc, furniture: doc.furniture.map((p) => (ids.has(p.id) ? f(p) : p)) });

function turned(p: PieceDoc, by: Rotation): PieceDoc {
  const before = pieceRect(p);
  const rot = addRotation(p.rot ?? 0, by);
  const after = pieceRect({ ...p, rot });
  const x = Math.max(0, before.x + Math.floor((before.w - after.w) / 2));
  const y = Math.max(0, before.y + Math.floor((before.h - after.h) / 2));
  const { rot: _old, ...rest } = p;
  return { ...rest, x, y, ...(rot ? { rot } : {}) };
}

function copies(doc: LayoutDoc, pieces: readonly PieceDoc[], dx: number, dy: number): PieceDoc[] {
  const ids = freshIds(doc, pieces.length);
  return pieces.map((p, i) => ({ ...p, id: ids[i]!, x: p.x + dx, y: p.y + dy }));
}

/** The entrance moved onto the new street side when the building turns (builder 2 does this properly). */
function turnBuilding(doc: LayoutDoc, orientation: Rotation): LayoutDoc {
  const next = setOrientation(doc, orientation);
  const edge = streetEdge(next);
  const onEdge = edge.some((t) => t.x === doc.entrance.x && t.y === doc.entrance.y);
  return onEdge || edge.length === 0 ? next : { ...next, entrance: edge[Math.floor(edge.length / 2)]! };
}

export function createStubCore(start: LayoutDoc, changed: () => void): StubCore {
  let h: History<LayoutDoc> = newHistory(start);
  let sel: Selection = EMPTY;
  let issues: readonly DocIssue[] = checkDoc(start).issues;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const recheck = (): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => ((issues = checkDoc(h.doc).issues), changed()), CHECK_MS);
  };
  const prune = (): void => {
    const pieces = new Set(h.doc.furniture.map((p) => p.id));
    const rooms = new Set(h.doc.rooms.map((r) => r.id));
    sel = { pieces: new Set([...sel.pieces].filter((id) => pieces.has(id))), rooms: new Set([...sel.rooms].filter((id) => rooms.has(id))) };
  };
  const set = (next: History<LayoutDoc>): void => {
    if (next === h) return;
    h = next;
    prune();
    recheck();
    changed();
  };
  const run = (cmd: Command<LayoutDoc>): void => set(execute(h, cmd));
  const selected = (): PieceDoc[] => h.doc.furniture.filter((p) => sel.pieces.has(p.id));
  const select: EditorApi['select'] = (ids, mode) => {
    const merge = (cur: ReadonlySet<DocId>, add: readonly DocId[] = []): Set<DocId> => {
      if (mode === 'replace') return new Set(add);
      const out = new Set(cur);
      for (const id of add) (mode === 'remove' || (mode === 'toggle' && out.has(id)) ? out.delete(id) : out.add(id));
      return out;
    };
    sel = { pieces: merge(sel.pieces, ids.pieces), rooms: merge(sel.rooms, ids.rooms) };
    changed();
  };
  let clip: PieceDoc[] = [];
  let pastes = 0;
  const addCopies = (label: string, source: readonly PieceDoc[], offset: number): void => {
    if (source.length === 0) return;
    const made = copies(h.doc, source, offset, offset);
    run(editCommand(label, (d) => ({ ...d, furniture: [...d.furniture, ...made] })));
    select({ pieces: made.map((p) => p.id) }, 'replace');
  };
  const core: StubCore = {
    tool: 'select', armed: null, cursor: null, message: null,
    api: {
      doc: () => h.doc, run, seal: () => void (h = seal(h)), selection: () => sel, select, issues: () => issues,
      transform: () => planTransform(h.doc.footprint, h.doc.orientation), snap: { walls: true, pieces: true },
      say: (text) => ((core.message = { text, at: performance.now() }), changed()), redraw: changed,
    },
    history: {
      undo: () => set(undo(h)), redo: () => set(redo(h)),
      undoLabel: () => (canUndo(h) ? h.undo.at(-1)!.label : null), redoLabel: () => (canRedo(h) ? h.redo.at(-1)!.label : null),
      reset: (doc) => ((sel = EMPTY), set(newHistory(doc))),
    },
    clipboard: {
      copy: () => ((clip = selected()), (pastes = 0), core.api.say(`Copied ${clip.length} piece${clip.length === 1 ? '' : 's'}.`)),
      paste: () => addCopies('Paste', clip, ++pastes),
      duplicate: () => addCopies('Duplicate', selected(), 1),
      selectAll: () => select({ pieces: h.doc.furniture.map((p) => p.id) }, 'replace'),
      deleteSelection: () => {
        const { pieces, rooms } = sel;
        if (pieces.size + rooms.size === 0) return;
        run(editCommand('Delete', (d) => ({ ...d, furniture: d.furniture.filter((p) => !pieces.has(p.id)), rooms: d.rooms.filter((r) => !rooms.has(r.id)) })));
      },
      rotateSelection: (by) => sel.pieces.size > 0 && run(editCommand('Rotate', (d) => mapPieces(d, sel.pieces, (p) => turned(p, by)))),
      nudgeSelection: (dx, dy) => sel.pieces.size > 0 && run(editCommand('Nudge', (d) => mapPieces(d, sel.pieces, (p) => ({ ...p, x: Math.max(0, p.x + dx), y: Math.max(0, p.y + dy) })), `nudge:${[...sel.pieces].join(',')}`)),
    },
    ops: {
      setPiece: (id, patch) => editCommand('Change piece', (d) => mapPieces(d, new Set([id]), (p) => ({ ...p, ...patch }))),
      setRoom: (id, patch) => editCommand(patch.name ? 'Rename room' : 'Change room', (d) => ({ ...d, rooms: d.rooms.map((r) => (r.id !== id ? r : patch.floor ? (({ colour: _c, ...rest }) => ({ ...rest, ...patch }))(r) : { ...r, ...patch })) })),
      deleteRoom: (id) => editCommand('Delete room', (d) => ({ ...d, rooms: d.rooms.filter((r) => r.id !== id) })),
      setOrientation: (o) => editCommand('Turn building', (d) => turnBuilding(d, o)),
    },
    place(kind, at) {
      const [w, hgt] = PIECES[kind].sizes[0]!;
      const [id] = freshIds(h.doc, 1);
      const piece: PieceDoc = { id: id!, kind, x: Math.max(0, at.x - Math.floor((w - 1) / 2)), y: Math.max(0, at.y - Math.floor((hgt - 1) / 2)), ...(PIECES[kind].seats === 'optional' ? { chairs: true } : {}) };
      run(editCommand(`Add ${PIECES[kind].label.toLowerCase()}`, (d) => ({ ...d, furniture: [...d.furniture, piece] })));
      select({ pieces: [piece.id] }, 'replace');
    },
  };
  return core;
}
