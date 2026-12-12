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
 * True when the transcript was started in one of `folders` or a folder below it. With no
 * folders open everything is kept. A sibling whose name starts with the folder's name and a
 * dash ("shop" and "shop-admin") cannot be told apart from a subfolder and is kept too.
 */
export function inWorkspace(transcriptPath: string, folders: readonly string[]): boolean {
  if (folders.length === 0) return true;
  const slug = slugOf(transcriptPath).toLowerCase();
  return folders.some((f) => {
    const own = projectSlug(f).toLowerCase();
    return slug === own || slug.startsWith(`${own}-`);
  });
}
