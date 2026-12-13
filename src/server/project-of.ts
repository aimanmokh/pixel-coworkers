import { realpathSync } from 'node:fs';
import { basename } from 'node:path';
import { projectKey } from '../core/layout-doc/project-key';

/**
 * The server's side of per-project layouts (docs/EDITOR.md, "Which layout the page shows"): the
 * key of a working folder, computed here because only the server knows real paths. The page only
 * ever sees keys and folder names, never a full path.
 */

const IGNORE_CASE = process.platform === 'win32' || process.platform === 'darwin';

/** The folder with links resolved, or as given when it cannot be resolved (gone, no access). */
export function realFolder(dir: string): string {
  try {
    return realpathSync.native(dir);
  } catch {
    return dir;
  }
}

export interface ProjectInfo {
  readonly key: string;
  readonly name: string;
}

/** A workspace folder (the extension's first folder, the CLI's --project) as the page names it. */
export function projectOfFolder(dir: string): ProjectInfo {
  const real = realFolder(dir);
  return { key: projectKey({ cwd: real, name: basename(real) }, IGNORE_CASE), name: basename(real) || real };
}

/** A session's project key from its working folder (null in older transcripts: then from its name). */
export function sessionProjectKey(cwd: string | null, name: string): string {
  return projectKey({ cwd: cwd ? realFolder(cwd) : null, name }, IGNORE_CASE);
}
