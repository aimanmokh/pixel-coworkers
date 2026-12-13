import type { DocIssue } from '../../core/layout-doc/validate';
import { DEFAULT_KEY } from '../../core/layout-doc/project-key';
import { DOC_LIMITS, type LayoutDoc } from '../../core/layout-doc/types';
import type { LayoutSummary } from '../layouts-client';
import type { LocalDraft } from './drafts';

/**
 * The layout manager's decisions, kept pure so they are tested without a page: which project is
 * active (docs/EDITOR.md, section 6), what the project switcher lists, whether Save is allowed,
 * whether a name is acceptable, and when to offer a locally autosaved draft back.
 */

export interface ProjectRef {
  readonly key: string;
  readonly name: string;
}

export type ActiveReason = 'pinned' | 'workspace' | 'recent' | 'none';

export interface ActiveProject {
  readonly project: ProjectRef | null;
  readonly reason: ActiveReason;
}

/** Pinned > the workspace's project > the most recently started lead session's > none. */
export function resolveActive(o: { readonly pinned: ProjectRef | null; readonly workspace: ProjectRef | null; readonly recent: readonly ProjectRef[] }): ActiveProject {
  if (o.pinned) return { project: o.pinned, reason: 'pinned' };
  if (o.workspace) return { project: o.workspace, reason: 'workspace' };
  const latest = o.recent[0];
  return latest ? { project: latest, reason: 'recent' } : { project: null, reason: 'none' };
}

export interface ProjectChoice {
  readonly key: string;
  readonly name: string;
  /** The name of its saved layout, or null when it uses the default. */
  readonly layout: string | null;
  readonly updated: number | null;
}

/** Known projects first (in their order), then projects that only have a saved layout. */
export function projectChoices(saved: readonly LayoutSummary[], known: readonly ProjectRef[]): ProjectChoice[] {
  const byKey = new Map(saved.filter((s) => s.key !== DEFAULT_KEY).map((s) => [s.key, s]));
  const knownChoices = known.map((p) => ({ key: p.key, name: p.name, layout: byKey.get(p.key)?.name ?? null, updated: byKey.get(p.key)?.updated ?? null }));
  const knownKeys = new Set(known.map((p) => p.key));
  const others = [...byKey.values()].filter((s) => !knownKeys.has(s.key)).map((s) => ({ key: s.key, name: s.name, layout: s.name, updated: s.updated }));
  return [...knownChoices, ...others];
}

export interface SaveState {
  readonly canSave: boolean;
  readonly errors: readonly DocIssue[];
  readonly warnings: readonly DocIssue[];
  readonly summary: string;
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export function saveState(issues: readonly DocIssue[]): SaveState {
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const summary = errors.length > 0 ? `${plural(errors.length, 'problem')} to fix` : warnings.length > 0 ? plural(warnings.length, 'warning') : 'No problems';
  return { canSave: errors.length === 0, errors, warnings, summary };
}

export function isDirty(saved: LayoutDoc | null, draft: LayoutDoc): boolean {
  return saved === null || (saved !== draft && JSON.stringify(saved) !== JSON.stringify(draft));
}

/** Why a layout or room name cannot be used, or null. */
export function nameError(name: string, what: 'layout' | 'room' = 'layout'): string | null {
  if (!name.trim()) return `Give the ${what} a name.`;
  if (name.length > DOC_LIMITS.nameChars) return `Keep the name to ${DOC_LIMITS.nameChars} characters.`;
  if (/[<>\u0000-\u001f]/.test(name)) return 'The name cannot contain < or >.';
  return null;
}

const FALLBACK: Readonly<Record<'default' | 'shipped', string>> = { default: 'the default office', shipped: 'the office as shipped' };

/** The pill for an unchanged draft: "Saved" when it is the layout this view saves to, else which fallback is in use. */
export function savedLabel(source: 'project' | 'default' | 'shipped', hasProject: boolean): string {
  if (source === 'project' || (source === 'default' && !hasProject)) return 'Saved';
  return `Using ${FALLBACK[source]}`;
}

export type NameEnd = 'enter' | 'blur' | 'save';
export type NameOutcome = { readonly kind: 'commit' } | { readonly kind: 'fix' | 'cancel'; readonly error: string };

/**
 * How the rename field ends: a good name is committed whatever ended it. A bad one stays open to
 * fix on Enter or Ctrl+S, and is dropped on blur, so the field never stays stuck open.
 */
export function nameOutcome(value: string, how: NameEnd): NameOutcome {
  const error = nameError(value);
  if (error === null) return { kind: 'commit' };
  return how === 'blur' ? { kind: 'cancel', error: `${error} The name was not changed.` } : { kind: 'fix', error };
}

/** A local draft is worth offering back when it is not simply the saved layout. */
export function shouldOfferRestore(draft: LocalDraft | null, saved: LayoutDoc): boolean {
  return draft !== null && isDirty(saved, draft.doc);
}
