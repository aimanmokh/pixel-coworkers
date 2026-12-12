/**
 * The roster with hires folded under their lead (docs/JUDGE-REVIEW.md B4): a lead, then one team
 * row ("8 helpers"), then the hires only when that team is open. A hire who needs you is always
 * listed. Pure, so the folding can be tested.
 */

export interface RosterEntry {
  readonly sid: string;
  readonly parent: string | null;
  readonly waiting: boolean;
}

export type RosterRow<T extends RosterEntry> =
  | { readonly kind: 'agent'; readonly item: T; readonly depth: 0 | 1 }
  | { readonly kind: 'team'; readonly lead: string; readonly count: number; readonly open: boolean };

export function rosterRows<T extends RosterEntry>(items: readonly T[], open: ReadonlySet<string>): RosterRow<T>[] {
  const leads = items.filter((i) => i.parent === null);
  const leadIds = new Set(leads.map((l) => l.sid));
  const rows: RosterRow<T>[] = [];
  for (const l of leads) {
    rows.push({ kind: 'agent', item: l, depth: 0 });
    const team = items.filter((i) => i.parent === l.sid);
    if (team.length === 0) continue;
    const isOpen = open.has(l.sid);
    rows.push({ kind: 'team', lead: l.sid, count: team.length, open: isOpen });
    for (const h of team) if (isOpen || h.waiting) rows.push({ kind: 'agent', item: h, depth: 1 });
  }
  for (const h of items) if (h.parent !== null && !leadIds.has(h.parent)) rows.push({ kind: 'agent', item: h, depth: 1 });
  return rows;
}
