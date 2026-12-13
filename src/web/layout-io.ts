import { isOutdatedLayout, MAX_DOC_CHARS, parseLayout, readLayout, type LayoutFile } from '../core/layout-file';

/**
 * Layouts in and out as JSON. In a browser tab the export downloads a file; inside the editor's
 * webview (where downloads may be blocked) it is copied to the clipboard instead, like Snapshot.
 * Imports come from a file or pasted text and are checked for shape here; whether the office still
 * works is shown by the editor, so a half-finished layout can be loaded and fixed.
 */

export function layoutJson(layout: LayoutFile): string {
  return `${JSON.stringify(layout, null, 2)}\n`;
}

/** Returns a short word for the button: what happened. */
export async function exportLayout(layout: LayoutFile): Promise<string> {
  const text = layoutJson(layout);
  if (window.__BULLPEN__) {
    try {
      await navigator.clipboard.writeText(text);
      return 'Copied';
    } catch {
      return 'Not allowed here';
    }
  }
  const blob = new Blob([text], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'bullpen-layout.json' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return 'Saved';
}

export type ImportResult = { readonly ok: true; readonly layout: LayoutFile } | { readonly ok: false; readonly error: string };

export function importLayoutText(text: string): ImportResult {
  if (text.length > MAX_DOC_CHARS) return { ok: false, error: 'That file is too big to be a Bullpen layout.' };
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That is not valid JSON.' };
  }
  if (isOutdatedLayout(readLayout(doc))) return { ok: false, error: 'That layout was made for an older building and does not fit this one.' };
  const layout = parseLayout(doc);
  return layout ? { ok: true, layout } : { ok: false, error: 'That is not a Bullpen layout (version 2).' };
}

export async function importLayoutFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_DOC_CHARS) return { ok: false, error: 'That file is too big to be a Bullpen layout.' };
  return importLayoutText(await file.text());
}
