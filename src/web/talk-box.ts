import { cleanTalk, MAX_TALK } from '../core/talk';

/**
 * The boss's talk box (Walk as Boss, E: talk), as state: who it is for, what is typed, and what
 * Enter will do, decided when it opens so the box can say so up front. Pure; boss-talk.ts puts it
 * on the page.
 */

/** Typed into a terminal Bullpen launched; copied by the editor (which says so); copied by the page. */
export type PageRoute = 'send' | 'copy-editor' | 'copy-local';

export interface TalkBox {
  readonly sid: string;
  readonly name: string;
  readonly text: string;
  readonly route: PageRoute;
}

export interface RouteInput {
  readonly sid: string;
  /** The page runs in the editor's webview (it can post to the extension). */
  readonly editor: boolean;
  /** Sessions whose terminal Bullpen launched, as the extension last reported them. */
  readonly launched: ReadonlySet<string>;
  /** A real Claude Code session (not a demo person or a helper), so the editor can know it. */
  readonly terminal: boolean;
}

export function pageRoute(r: RouteInput): PageRoute {
  if (!r.editor || !r.terminal) return 'copy-local';
  return r.launched.has(r.sid) ? 'send' : 'copy-editor';
}

const LABELS: Readonly<Record<PageRoute, string>> = {
  send: 'Enter: send to terminal',
  'copy-editor': 'Enter: copy (not launched from Bullpen)',
  'copy-local': 'Enter: copy to clipboard',
};

export function routeLabel(route: PageRoute): string {
  return LABELS[route];
}

export function openTalk(sid: string, name: string, route: PageRoute): TalkBox {
  return { sid, name, text: '', route };
}

export function typeInto(box: TalkBox, text: string): TalkBox {
  return { ...box, text: text.slice(0, MAX_TALK) };
}

/** While the box is open, WASD, E, Q and B belong to the text, not the boss. */
export function blocksBossKeys(box: TalkBox | null): boolean {
  return box !== null;
}

export type TalkKey = 'send' | 'newline' | 'close';

export function talkKey(e: { readonly key: string; readonly shiftKey: boolean; readonly isComposing: boolean }): TalkKey | null {
  if (e.isComposing) return null;
  if (e.key === 'Escape') return 'close';
  if (e.key !== 'Enter') return null;
  return e.shiftKey ? 'newline' : 'send';
}

/** The words to deliver, or null when there is nothing to say. */
export function submitTalk(box: TalkBox): string | null {
  return cleanTalk(box.text);
}
