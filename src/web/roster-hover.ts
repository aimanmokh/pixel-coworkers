/**
 * The side panel follows your attention: the roster row under the mouse lights its person in the
 * scene (F04), and the task card shows only for the lead you hover or follow (PPL-12).
 */

let hoveredSid: string | null = null;

export function rosterHovered(): string | null {
  return hoveredSid;
}

export function setRosterHovered(sid: string | null): void {
  hoveredSid = sid;
}

/** Track which roster row the mouse is over. */
export function bindRosterHover(list: HTMLElement): void {
  list.addEventListener('mouseover', (e) => setRosterHovered((e.target as HTMLElement).closest<HTMLElement>('[data-sid]')?.dataset.sid ?? null));
  list.addEventListener('mouseleave', () => setRosterHovered(null));
}

interface Member {
  readonly sid: string;
  readonly parent: string | null;
}

/** The leads to show a task card for: those in focus, or whose helper is in focus. */
export function focusLeads<L extends Member>(leads: readonly L[], all: readonly Member[], focus: readonly (string | null)[]): L[] {
  const ids = new Set(focus.filter((s): s is string => !!s));
  const leadOf = (sid: string): string => all.find((c) => c.sid === sid)?.parent ?? sid;
  const wanted = new Set([...ids].map(leadOf));
  return leads.filter((l) => wanted.has(l.sid));
}
