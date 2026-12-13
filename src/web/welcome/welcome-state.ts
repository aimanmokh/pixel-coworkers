import { DEFAULT_KEY } from '../../core/layout-doc/project-key';
import type { LayoutDoc } from '../../core/layout-doc/types';
import { templateById, type TemplateId } from '../../core/templates';
import type { LayoutsClient } from '../layouts-client';

/**
 * The first-run welcome's decisions, apart from the page: whether it shows (not seen, no layout
 * saved, not turned off with ?welcome=0; or the user unticked "Don't show this again"), where that
 * is kept (the extension's globalState when the page runs in an editor view, localStorage always),
 * and what choosing an office does. A choice never overwrites a layout saved elsewhere: the default
 * is written only when nothing is saved, or when what is saved is the welcome's own earlier pick.
 */

export const SEEN_KEY = 'bullpen.welcome.seen';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type WelcomeStep = 'intro' | 'office' | 'keys';
/** Never closed yet, closed with "Don't show this again" ticked, or closed with it unticked. */
export type WelcomeMemory = 'unset' | 'seen' | 'again';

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
  /** A key cap, a button on the page, or a mouse action. */
  readonly kind: 'key' | 'button' | 'mouse';
  readonly what: string;
}

/** Checked against boss-mode.ts and boss-interact.ts (B, E, Q), main.ts (N; E opens the editor outside the mode) and the stage click. */
export const QUICK_KEYS: readonly QuickKey[] = [
  { keys: 'B', kind: 'key', what: 'Walk as Boss: WASD or arrows to walk, B or Esc to sit back down' },
  { keys: 'E', kind: 'key', what: 'As Boss: talk to the agent next to you, pet the dog, or use what is there' },
  { keys: 'Q', kind: 'key', what: 'As Boss: see that agent\'s work' },
  { keys: 'N', kind: 'key', what: 'Jump to the next agent who needs you' },
  { keys: 'Edit office', kind: 'button', what: 'Change rooms, walls and furniture (or press E when not walking)' },
  { keys: 'Click', kind: 'mouse', what: 'Click an agent to follow them and read what they do' },
];

export type ChoiceResult =
  | { readonly kind: 'kept' }
  | { readonly kind: 'cleared' }
  | { readonly kind: 'edit'; readonly cleared: boolean }
  | { readonly kind: 'exists' }
  | { readonly kind: 'saved'; readonly doc: LayoutDoc }
  | { readonly kind: 'error'; readonly message: string };

export function welcomeSuppressed(search: string): boolean {
  return new URLSearchParams(search).get('welcome') === '0';
}

export function shouldShowWelcome(o: { readonly suppressed: boolean; readonly memory: WelcomeMemory; readonly saved: boolean }): boolean {
  if (o.suppressed || o.memory === 'seen') return false;
  return o.memory === 'again' || !o.saved;
}

export function welcomeSteps(saved: boolean): WelcomeStep[] {
  return saved ? ['intro', 'keys'] : ['intro', 'office', 'keys'];
}

/** What the extension put in the page (literal `true` flags only); null outside an editor view. */
export function injectedMemory(page: { readonly editor?: unknown; readonly welcomeSeen?: unknown; readonly welcomeAgain?: unknown } | undefined): WelcomeMemory | null {
  if (page?.editor !== true) return null;
  if (page.welcomeAgain === true) return 'again';
  return page.welcomeSeen === true ? 'seen' : 'unset';
}

/** The extension's messages about the welcome, exactly: "Pixel Coworkers: Show Welcome", or another office page closed it. */
export function welcomeMessage(msg: unknown): 'show' | 'closed' | null {
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg) || Object.keys(msg).length !== 1) return null;
  const type = (msg as { type?: unknown }).type;
  return type === 'showWelcome' ? 'show' : type === 'welcomeClosed' ? 'closed' : null;
}

export interface SeenStore {
  memory(): WelcomeMemory;
  /** It closed: the checkbox's "Don't show this again". */
  remember(dontShow: boolean): void;
}

function stored(storage: StorageLike | null): WelcomeMemory {
  try {
    const v = storage?.getItem(SEEN_KEY);
    return v === 'true' ? 'seen' : v === 'again' ? 'again' : 'unset';
  } catch {
    return 'unset';
  }
}

export function seenStore(storage: StorageLike | null, bridge: { readonly injected: WelcomeMemory | null; tell?(dontShow: boolean): void }): SeenStore {
  let local: WelcomeMemory | null = null;
  return {
    memory: () => local ?? (bridge.injected && bridge.injected !== 'unset' ? bridge.injected : stored(storage)),
    remember: (dontShow) => {
      local = dontShow ? 'seen' : 'again';
      bridge.tell?.(dontShow);
      try {
        storage?.setItem(SEEN_KEY, dontShow ? 'true' : 'again');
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

const sameDoc = (a: LayoutDoc, b: LayoutDoc): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Nothing saved, only the welcome's own pick (`mine`, as read back), or a layout from elsewhere. */
async function savedBy(client: LayoutsClient, mine: LayoutDoc | null): Promise<'none' | 'mine' | 'other'> {
  const [list, def] = await Promise.all([client.list(), client.get(DEFAULT_KEY)]);
  if (list.length === 0 && def === null) return 'none';
  const onlyDefault = list.every((s) => s.key === DEFAULT_KEY);
  return mine && def && onlyDefault && sameDoc(def, mine) ? 'mine' : 'other';
}

async function saveTemplate(id: TemplateId, client: LayoutsClient): Promise<ChoiceResult> {
  const doc = templateById(id)!.doc();
  await client.put(DEFAULT_KEY, doc);
  return { kind: 'saved', doc: (await client.get(DEFAULT_KEY)) ?? doc };
}

/**
 * What choosing a card does, given the welcome's own earlier pick (`mine`, or null): a template
 * becomes the default; Classic office keeps the shipped office (removing the earlier pick); Blank
 * goes to the editor (also removing it). A layout saved elsewhere is never touched.
 */
export async function applyChoice(id: TemplateId, client: LayoutsClient, mine: LayoutDoc | null): Promise<ChoiceResult> {
  try {
    const by = await savedBy(client, mine);
    if (by === 'mine' && (id === 'bullpen' || id === 'blank')) await client.remove(DEFAULT_KEY);
    if (id === 'blank') return { kind: 'edit', cleared: by === 'mine' };
    if (by === 'other') return { kind: 'exists' };
    if (id === 'bullpen') return { kind: by === 'mine' ? 'cleared' : 'kept' };
    return await saveTemplate(id, client);
  } catch (err) {
    return { kind: 'error', message: err instanceof Error ? err.message : 'Pixel Coworkers could not save that office.' };
  }
}

/** The template to show behind the dialog for a card: Blank and, until the welcome saved another office, Classic office are the office already shown. */
export function previewTarget(id: TemplateId | null, mineSaved: boolean): TemplateId | null {
  if (id === null || id === 'blank') return null;
  return id === 'bullpen' && !mineSaved ? null : id;
}
