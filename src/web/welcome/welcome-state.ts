import { DEFAULT_KEY } from '../../core/layout-doc/project-key';
import type { LayoutDoc } from '../../core/layout-doc/types';
import { templateById, type TemplateId } from '../../core/templates';
import type { LayoutsClient } from '../layouts-client';

/**
 * The first-run welcome's decisions, apart from the page: whether it shows (not seen, no layout
 * saved, not turned off with ?welcome=0), where "seen" is kept (the extension's globalState when
 * the page runs in an editor view, localStorage always), and what choosing an office does. A
 * choice never overwrites a saved layout: the default is written only when nothing is saved.
 */

export const SEEN_KEY = 'bullpen.welcome.seen';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type WelcomeStep = 'intro' | 'office' | 'keys';

export interface OfficeChoice {
  readonly id: TemplateId;
  readonly recommended: boolean;
}

export const OFFICE_CHOICES: readonly OfficeChoice[] = [
  { id: 'bullpen', recommended: true },
  { id: 'small-studio', recommended: false },
  { id: 'big-open-office', recommended: false },
  { id: 'blank', recommended: false },
];

export interface QuickKey {
  readonly keys: string;
  readonly what: string;
}

/** Checked against boss-mode.ts (B, E, Q), main.ts (E opens the editor outside the mode) and the stage click. */
export const QUICK_KEYS: readonly QuickKey[] = [
  { keys: 'B', what: 'Walk as Boss: WASD or arrows to walk, B or Esc to sit back down' },
  { keys: 'E', what: 'Talk to the agent you stand next to (as Boss)' },
  { keys: 'Q', what: 'See that agent\'s work (as Boss)' },
  { keys: 'Edit office', what: 'Change rooms, walls and furniture (E when not walking)' },
  { keys: 'Click', what: 'Click an agent to follow them and read what they do' },
];

export type ChoiceResult =
  | { readonly kind: 'kept' }
  | { readonly kind: 'edit' }
  | { readonly kind: 'exists' }
  | { readonly kind: 'saved'; readonly doc: LayoutDoc }
  | { readonly kind: 'error'; readonly message: string };

export function welcomeSuppressed(search: string): boolean {
  return new URLSearchParams(search).get('welcome') === '0';
}

export function shouldShowWelcome(o: { readonly suppressed: boolean; readonly seen: boolean; readonly saved: boolean }): boolean {
  return !o.suppressed && !o.seen && !o.saved;
}

export function welcomeSteps(saved: boolean): WelcomeStep[] {
  return saved ? ['intro', 'keys'] : ['intro', 'office', 'keys'];
}

/** The extension puts `welcomeSeen: true` in the page; anything else means not seen. */
export function injectedSeen(v: unknown): boolean {
  return v === true;
}

/** The extension's "Bullpen: Show Welcome" command, exactly. */
export function showWelcomeRequest(msg: unknown): boolean {
  return typeof msg === 'object' && msg !== null && (msg as { type?: unknown }).type === 'showWelcome';
}

export interface SeenStore {
  seen(): boolean;
  markSeen(): void;
}

export function seenStore(storage: StorageLike | null, bridge: { readonly injected: boolean; tell?(): void }): SeenStore {
  let local = false;
  const read = (): boolean => {
    try {
      return storage?.getItem(SEEN_KEY) === 'true';
    } catch {
      return false;
    }
  };
  return {
    seen: () => bridge.injected || local || read(),
    markSeen: () => {
      local = true;
      bridge.tell?.();
      try {
        storage?.setItem(SEEN_KEY, 'true');
      } catch {
        // storage blocked: the extension (if any) and this page load still remember
      }
    },
  };
}

/** Any project layout or a default on the server. Unreachable counts as saved: nothing could be saved anyway. */
export async function hasSavedLayout(client: Pick<LayoutsClient, 'list' | 'get'>): Promise<boolean> {
  try {
    const [list, def] = await Promise.all([client.list(), client.get(DEFAULT_KEY)]);
    return list.length > 0 || def !== null;
  } catch {
    return true;
  }
}

/** What choosing a card does: the shipped office stays as it is, Blank goes to the editor, a template becomes the default. */
export async function applyChoice(id: TemplateId, client: LayoutsClient): Promise<ChoiceResult> {
  if (id === 'bullpen') return { kind: 'kept' };
  if (id === 'blank') return { kind: 'edit' };
  if (await hasSavedLayout(client)) return { kind: 'exists' };
  const doc = templateById(id)!.doc();
  try {
    await client.put(DEFAULT_KEY, doc);
    return { kind: 'saved', doc };
  } catch (err) {
    return { kind: 'error', message: err instanceof Error ? err.message : 'Bullpen could not save that office.' };
  }
}
