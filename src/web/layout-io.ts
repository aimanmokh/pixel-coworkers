import { checkDoc } from '../core/layout-doc/validate';
import { migrateV2 } from '../core/layout-doc/migrate';
import { DOC_LIMITS, DOC_VERSION, type LayoutDoc } from '../core/layout-doc/types';
import { isOutdatedLayout, MAX_DOC_CHARS, parseLayout, readLayout, type LayoutFile } from '../core/layout-file';

/**
 * Layouts in and out as JSON. In a browser tab the export downloads a file; inside the editor's
 * webview (where downloads may be blocked) it is copied to the clipboard instead, like Snapshot.
 * Imports come from a file or pasted text and only ever go through JSON.parse and the strict
 * parser (nothing in a file is run, and only known fields are kept). Whether the office works is
 * shown by the editor, so a half-finished layout can be loaded and fixed.
 */

/** Text a little over the document cap is refused before it is parsed. */
const MAX_IMPORT_CHARS = DOC_LIMITS.chars + 64 * 1024;
const DOC_FIELDS = ['version', 'name', 'template', 'orientation', 'footprint', 'rooms', 'walls', 'doorways', 'windows', 'entrance', 'gates', 'standing', 'walkways', 'furniture'];
const REQUIRED_FIELDS = ['name', 'orientation', 'footprint', 'rooms', 'walls', 'doorways', 'windows', 'entrance', 'furniture'];

export function docJson(doc: LayoutDoc): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function docFileName(doc: LayoutDoc): string {
  const slug = doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `pixel-coworkers-${slug || 'layout'}.json`;
}

/** Download (or, in the editor's webview, copy) some JSON. Returns a short word for what happened. */
async function sendOut(text: string, fileName: string): Promise<string> {
  if (window.__BULLPEN__) {
    try {
      await navigator.clipboard.writeText(text);
      return 'Copied';
    } catch {
      return 'Not allowed here';
    }
  }
  const blob = new Blob([text], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return 'Saved';
}

export function exportDoc(doc: LayoutDoc): Promise<string> {
  return sendOut(docJson(doc), docFileName(doc));
}

export type DocImport =
  | { readonly ok: true; readonly doc: LayoutDoc; readonly migrated: boolean; readonly errors: number; readonly note: string }
  | { readonly ok: false; readonly error: string };

const fail = (error: string): DocImport => ({ ok: false, error });

/** Why a version 3 object did not parse, in words a person can act on. */
function badDocReason(raw: Record<string, unknown>): string {
  const unknown = Object.keys(raw).filter((k) => !DOC_FIELDS.includes(k));
  if (unknown.length > 0) return `It has an unknown field: ${unknown.slice(0, 3).join(', ')}.`;
  const missing = REQUIRED_FIELDS.filter((k) => raw[k] === undefined || raw[k] === null);
  if (missing.length > 0) return `These parts are missing or broken: ${missing.join(', ')}.`;
  const name = raw.name;
  if (typeof name !== 'string' || !name.trim() || name.length > DOC_LIMITS.nameChars || /[<>\u0000-\u001f]/.test(name)) {
    return `Its name must be 1 to ${DOC_LIMITS.nameChars} characters, without < or >.`;
  }
  if (Array.isArray(raw.furniture) && raw.furniture.length > DOC_LIMITS.furniture) return `It has more than ${DOC_LIMITS.furniture} pieces of furniture.`;
  return 'Some of its rooms, walls or furniture are not valid (an unknown piece, size or floor, or a number out of range).';
}

function fromV3(raw: Record<string, unknown>): DocImport {
  const c = checkDoc(raw);
  if (!c.doc) return fail(`That layout cannot be read. ${badDocReason(raw)}`);
  const errors = c.issues.filter((i) => i.severity === 'error').length;
  const note = errors === 0 ? 'Layout loaded. Save to keep it.' : `Layout loaded with ${errors} problem${errors === 1 ? '' : 's'} to fix before saving.`;
  return { ok: true, doc: c.doc, migrated: false, errors, note };
}

/** Version 1 and 2 files: converted even with problems (the editor lists them), unless made for another building. */
function fromV2(raw: unknown): DocImport {
  if (isOutdatedLayout(readLayout(raw))) return fail('That layout was made for an older building and does not fit this one.');
  const layout = parseLayout(raw);
  if (layout === null) return fail('That is not a Pixel Coworkers layout.');
  const r = fromV3(migrateV2(layout) as unknown as Record<string, unknown>);
  return r.ok ? { ...r, migrated: true, note: `Layout from an older version of Pixel Coworkers, converted. ${r.note}` } : r;
}

export function importDocText(text: string): DocImport {
  if (text.length > MAX_IMPORT_CHARS) return fail('That file is too big to be a Pixel Coworkers layout.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('That is not valid JSON.');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return fail('That is not a Pixel Coworkers layout.');
  const version = (raw as { version?: unknown }).version;
  if (version === 1 || version === 2) return fromV2(raw);
  if (typeof version === 'number' && version > DOC_VERSION) return fail('That layout was made by a newer version of Pixel Coworkers. Update Pixel Coworkers to open it.');
  if (version !== DOC_VERSION) return fail('That is not a Pixel Coworkers layout.');
  return fromV3(raw as Record<string, unknown>);
}

export async function importDocFile(file: File): Promise<DocImport> {
  if (file.size > MAX_IMPORT_CHARS) return fail('That file is too big to be a Pixel Coworkers layout.');
  return importDocText(await file.text());
}

/* Version 2 (legacy): plain version 2 layouts, still read by migration and its tests. */

export function layoutJson(layout: LayoutFile): string {
  return `${JSON.stringify(layout, null, 2)}\n`;
}

/** Returns a short word for the button: what happened. */
export function exportLayout(layout: LayoutFile): Promise<string> {
  return sendOut(layoutJson(layout), 'pixel-coworkers-layout.json');
}

export type ImportResult = { readonly ok: true; readonly layout: LayoutFile } | { readonly ok: false; readonly error: string };

export function importLayoutText(text: string): ImportResult {
  if (text.length > MAX_DOC_CHARS) return { ok: false, error: 'That file is too big to be a Pixel Coworkers layout.' };
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That is not valid JSON.' };
  }
  if (isOutdatedLayout(readLayout(doc))) return { ok: false, error: 'That layout was made for an older building and does not fit this one.' };
  const layout = parseLayout(doc);
  return layout ? { ok: true, layout } : { ok: false, error: 'That is not a Pixel Coworkers layout (version 2).' };
}

export async function importLayoutFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_DOC_CHARS) return { ok: false, error: 'That file is too big to be a Pixel Coworkers layout.' };
  return importLayoutText(await file.text());
}
