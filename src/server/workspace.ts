/**
 * Which transcripts belong to the folders open in the editor. Claude Code stores each
 * session under ~/.claude/projects/<slug>/, where the slug is the working directory with
 * every character that is not a letter or digit turned into '-'.
 */

export function projectSlug(folder: string): string {
  return folder.replace(/[^A-Za-z0-9]/g, '-');
}

/** The project directory a transcript lives in (parent folder name), however the path is written. */
function slugOf(transcriptPath: string): string {
  const parts = transcriptPath.split(/[\\/]/).filter(Boolean);
  return parts.at(-2) ?? '';
}

/**
 * Fallback from the project directory name alone, for transcripts whose working folder could not
 * be read. With no folders open everything is kept. A sibling whose name starts with the folder's
 * name and a dash ("shop" and "shop-admin") cannot be told apart from a subfolder here.
 */
export function inWorkspace(transcriptPath: string, folders: readonly string[]): boolean {
  if (folders.length === 0) return true;
  const slug = slugOf(transcriptPath).toLowerCase();
  return folders.some((f) => {
    const own = projectSlug(f).toLowerCase();
    return slug === own || slug.startsWith(`${own}-`);
  });
}

const normalise = (p: string, ignoreCase: boolean): string => {
  const flat = p.replace(/\\/g, '/').replace(/\/+$/, '');
  return ignoreCase ? flat.toLowerCase() : flat;
};

/** True when `cwd` is one of `folders` or below one (whole path segments only, so "shop-admin" is not "shop"). */
export function cwdInFolders(cwd: string, folders: readonly string[], ignoreCase: boolean): boolean {
  const own = normalise(cwd, ignoreCase);
  return folders.some((f) => {
    const root = normalise(f, ignoreCase);
    return own === root || own.startsWith(`${root}/`);
  });
}

/**
 * The LiveSource filter for "this workspace only": the working folder recorded in the transcript
 * decides; when none could be read, the project directory name is the fallback.
 */
export function workspaceFilter(folders: readonly string[], ignoreCase = process.platform !== 'linux'): (path: string, cwd: string | null) => boolean {
  if (folders.length === 0) return () => true;
  return (path, cwd) => (cwd ? cwdInFolders(cwd, folders, ignoreCase) : inWorkspace(path, folders));
}
