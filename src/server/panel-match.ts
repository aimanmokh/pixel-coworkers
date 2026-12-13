import { isClaudeProcess, terminalAncestor, type PidRecord } from './claude-procs';
import type { Proc } from './proc-list';

/**
 * Sessions running in the Claude Code chat panel (a webview in the official extension, not a
 * terminal). Claude Code's pid file names how a session was started; the panel's entrypoint is
 * "claude-vscode". Only panel processes under this editor's own extension host count, so a panel
 * open in another window is never taken for one here. Pure: everything is passed in.
 */

export const PANEL_ENTRYPOINT = 'claude-vscode';

export type Place = 'panel' | 'terminal' | 'none';

export function classifySession(sid: string, records: Iterable<PidRecord>): Place {
  let place: Place = 'none';
  for (const r of records) {
    if (r.sid !== sid) continue;
    if (r.entrypoint === PANEL_ENTRYPOINT) return 'panel';
    place = 'terminal';
  }
  return place;
}

/** Panel records of running claude processes started by this editor (hostPid: its extension host). */
export function windowPanels(procs: readonly Proc[], records: ReadonlyMap<number, PidRecord>, hostPid: number | null): PidRecord[] {
  if (hostPid === null) return [];
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const host = new Set([hostPid]);
  return procs.flatMap((p) => {
    const r = records.get(p.pid);
    if (!r || r.entrypoint !== PANEL_ENTRYPOINT || !isClaudeProcess(p)) return [];
    return terminalAncestor(p.pid, byPid, host) === null ? [] : [r];
  });
}

export interface PanelMatch {
  readonly kind: 'panel';
  /** Live chat panels in this window: more than one means the message goes to the active one. */
  readonly panels: number;
}

/** The session is live in a chat panel of this window, or null. */
export function panelMatch(sid: string, procs: readonly Proc[], records: ReadonlyMap<number, PidRecord>, hostPid: number | null): PanelMatch | null {
  const panels = windowPanels(procs, records, hostPid);
  return classifySession(sid, panels) === 'panel' ? { kind: 'panel', panels: panels.length } : null;
}
