/**
 * Which saved office belongs to which project (docs/EDITOR.md, "Per-project layouts"). A project is
 * the working folder its Claude Code sessions run in. Its key is the folder's last name, made safe,
 * plus a short hash of the whole normalised path: stable across runs, unique enough to tell two
 * "app" folders apart, safe as a file name, and it never writes the full path to disk or the page.
 * Pure and synchronous, so the server and the page compute the same key.
 */

/** The global default office's key; project keys always end in "-<hash>", so they never equal it. */
export const DEFAULT_KEY = 'default';
/** A file-name-safe key: what the layouts API accepts (no dots, slashes or upper case, so no path escape). */
export const LAYOUT_KEY = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function isLayoutKey(v: unknown): v is string {
  return typeof v === 'string' && LAYOUT_KEY.test(v);
}

/** Forward slashes, no trailing slash, and lower case where the file system ignores case. */
export function normaliseFolder(folder: string, ignoreCase: boolean): string {
  const flat = folder.trim().replace(/\\/g, '/').replace(/\/+$/, '') || '/';
  return ignoreCase ? flat.toLowerCase() : flat;
}

/** 53-bit string hash (cyrb53), as 11 base-36 digits. Not for security: an id, not a secret. */
export function hash53(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}

/** The folder's last name as a key part: lower case letters, digits and dashes, at most 32. */
export function nameSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '') || 'project';
}

export interface ProjectRef {
  /** The working folder (the real path, links resolved), when known. */
  readonly cwd?: string | null;
  /** The project's display name (its folder's last name), the fallback when the folder is unknown. */
  readonly name: string;
}

/**
 * The project's layout key: "<name>-<hash of the folder>", or "<name>-n<hash of the name>" when only
 * the name is known (older transcripts). `ignoreCase` should be true on Windows and macOS.
 */
export function projectKey(ref: ProjectRef, ignoreCase: boolean): string {
  if (ref.cwd && ref.cwd.trim()) {
    const folder = normaliseFolder(ref.cwd, ignoreCase);
    const last = folder.split('/').filter(Boolean).pop() ?? ref.name;
    return `${nameSlug(last)}-${hash53(folder)}`;
  }
  return `${nameSlug(ref.name)}-n${hash53(ref.name.toLowerCase())}`;
}
