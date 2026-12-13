import { cleanTalk, MAX_TALK } from '../core/talk';

/**
 * The boss's talk box (Walk as Boss, E: talk), as state: who it is for, what is typed, and what
 * Enter will do, decided when it opens so the box can say so up front. Pure; boss-talk.ts puts it
 * on the page.
 */

/**
 * Typed into the session's terminal; the editor is still looking for it; the user picks among
 * several Claude terminals; pasted into the Claude Code chat panel (the user presses Enter there);
 * copied by the editor (no terminal found, it says so); copied by the page.
 */
export type PageRoute = 'send' | 'finding' | 'pick' | 'paste' | 'copy-editor' | 'copy-local';

export interface TalkBox {
  readonly sid: string;
  readonly name: string;
  readonly text: string;
  readonly route: PageRoute;
  /** Live Claude chat panels in the window (paste route only; 0 otherwise). */
  readonly panels: number;
  /** Show the "turn on Use Terminal" tip (paste route only). */
  readonly tip: boolean;
}

/** What the editor said about a chat-panel session. */
export interface PanelInfo {
  readonly panels: number;
  readonly tip: boolean;
}

export interface RouteInput {
  readonly sid: string;
  /** The page runs in the editor's webview (it can post to the extension). */
  readonly editor: boolean;
  /** Sessions whose terminal Pixel Coworkers launched, as the extension last reported them. */
  readonly launched: ReadonlySet<string>;
  /** A real Claude Code session (not a demo person or a helper), so the editor can know it. */
  readonly terminal: boolean;
}

export function pageRoute(r: RouteInput): PageRoute {
  if (!r.editor || !r.terminal) return 'copy-local';
  return r.launched.has(r.sid) ? 'send' : 'finding';
}

/** The editor's answer (editor.ts reachAnswer) as a route. */
export function reachRoute(answer: 'send' | 'pick' | 'copy' | 'paste'): PageRoute {
  return answer === 'copy' ? 'copy-editor' : answer;
}

/** The open box with the editor's answer applied, if the answer is for it and it goes through the editor. */
export function withRoute(box: TalkBox | null, sid: string, route: PageRoute, panel: PanelInfo = { panels: 0, tip: false }): TalkBox | null {
  if (!box || box.sid !== sid || box.route === 'copy-local') return box;
  return route === 'paste' ? { ...box, route, panels: panel.panels, tip: panel.tip } : { ...box, route, panels: 0, tip: false };
}

/** Said under the route when the panel cannot be chosen per session. */
export function footerNote(box: TalkBox): string | null {
  return box.route === 'paste' && box.panels > 1 ? 'Goes to the active Claude panel' : null;
}

export const TIP_TEXT = 'Tip: turn on Claude Code › Use Terminal to send directly';

export function tipShown(box: TalkBox): boolean {
  return box.route === 'paste' && box.tip;
}

export function dismissTip(box: TalkBox): TalkBox {
  return { ...box, tip: false };
}

const LABELS: Readonly<Record<PageRoute, string>> = {
  send: 'Enter: send to terminal',
  finding: 'Enter: send (looking for its terminal…)',
  pick: 'Enter: choose its terminal, then send',
  paste: 'Enter: paste into Claude panel (then press Enter)',
  'copy-editor': 'Enter: copy (not in a VS Code terminal)',
  'copy-local': 'Enter: copy to clipboard',
};

export function routeLabel(route: PageRoute): string {
  return LABELS[route];
}

export function openTalk(sid: string, name: string, route: PageRoute): TalkBox {
  return { sid, name, text: '', route, panels: 0, tip: false };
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

/** Who the box is for: the first name the roster shows, and the session. */
export interface TalkWho {
  readonly sid: string;
  firstName(): string;
}

/** Unsent words per session, kept when the agent walked off mid-sentence. */
export type Drafts = ReadonlyMap<string, string>;

/** Open the box for an agent, with any draft left for them. */
export function openFor(who: TalkWho, route: PageRoute, drafts: Drafts): TalkBox {
  return typeInto(openTalk(who.sid, who.firstName(), route), drafts.get(who.sid) ?? '');
}

/** "You → Haris": the agent's name as the roster says it, not their project. */
export function talkHeading(box: TalkBox): string {
  return `You → ${box.name}`;
}

/** The drafts with what is typed in `box` kept (or dropped when blank). */
export function keepDraft(drafts: Drafts, box: TalkBox): Drafts {
  if (!box.text.trim()) return forgetDraft(drafts, box.sid);
  return new Map(drafts).set(box.sid, box.text);
}

export function forgetDraft(drafts: Drafts, sid: string): Drafts {
  if (!drafts.has(sid)) return drafts;
  const next = new Map(drafts);
  next.delete(sid);
  return next;
}

/** Scene pixels per tile (core/office.ts TILE). */
const TILE_PX = 16;
/** Past this many tiles from the boss, a conversation is over. */
export const TALK_REACH_TILES = 3;

/** Close the box: the agent walked more than about three tiles from the boss, off the screen, or the boss sat down. */
export function talkLetGo(agent: { readonly x: number; readonly y: number }, boss: { readonly x: number; readonly y: number } | null, onScreen: boolean): boolean {
  if (!boss || !onScreen) return true;
  return Math.hypot(agent.x - boss.x, agent.y - boss.y) / TILE_PX > TALK_REACH_TILES;
}
