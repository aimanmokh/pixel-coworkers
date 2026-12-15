import { MAX_TALK } from '../core/talk';
import { LIFE } from './anime-life/stage';
import './boss-talk.css';
import type { Character } from './character';
import { hasTerminal, onReach, type Editor } from './editor';
import { toScreen, type View } from './overlay';
import { figureHeadLift } from './people/pack-draw';
import { blocksBossKeys, dismissTip, footerNote, forgetDraft, keepDraft, openFor, pageRoute, reachRoute, routeLabel, submitTalk, talkHeading, talkKey, talkLetGo, TIP_TEXT, tipShown, typeInto, withRoute, type Drafts, type TalkBox } from './talk-box';
import { guardAfterLetGo, routeKey, type TypingGuard } from './talk-guard';
import { placeTalkBox, type Area, type Pt } from './talk-place';
import { visibleStage } from './visible-stage';

/**
 * The boss's talk box on the page (Walk as Boss, E: talk): a small text field beside the agent,
 * on the side away from the boss (talk-place.ts), with a tail pointing at them. If the agent walks
 * off, the box closes and keeps what was typed as a draft for when the boss next talks to them. Enter delivers the words: the editor
 * types them into the VS Code terminal running that session (it finds the terminal itself, and
 * asks when several could be it), pastes them into the Claude Code chat panel for the user to send
 * with Enter, or copies them with a note to paste. It never presses anything in a permission prompt.
 */

export interface TalkHost {
  readonly stage: HTMLCanvasElement;
  readonly chars: ReadonlyMap<string, Character>;
  view(): View;
  readonly editor: Editor | null;
  /** Sessions whose terminal Pixel Coworkers launched (editor.ts launchedSessions). */
  launched(): ReadonlySet<string>;
  /** The boss on foot (scene pixels), or null once seated. */
  boss(): { readonly x: number; readonly y: number } | null;
  /** The boss's speech bubble with the words. */
  say(text: string, to: string): void;
  /** A soft UI sound on sending. */
  chime(): void;
}

export interface BossTalk {
  open(who: Character): void;
  isOpen(): boolean;
  /** Keep the box beside the agent and the agent facing the boss; close when either has left. */
  tick(now: number): void;
}

/** The standing head point above the feet (as boss-prompt.ts). */
const HEAD_LIFT_PX = 30;
const FACE_MS = 400;
const TOAST_MS = 2400;
/** The box keeps this far (CSS px) inside the visible part of the stage. */
const EDGE = 8;

interface Parts {
  readonly root: HTMLDivElement;
  readonly head: HTMLDivElement;
  readonly field: HTMLTextAreaElement;
  readonly route: HTMLElement;
  readonly note: HTMLElement;
  readonly tip: HTMLDivElement;
}

export function wireBossTalk(host: TalkHost): BossTalk {
  const parts = build();
  let box: TalkBox | null = null;
  let drafts: Drafts = new Map();
  let guard: TypingGuard | null = null;
  guardKeys(() => guard, (next) => (guard = next));
  const close = (): void => {
    box = null;
    parts.root.hidden = true;
    parts.field.blur();
  };
  const send = (): void => {
    if (!box) return;
    const text = submitTalk(box);
    drafts = forgetDraft(drafts, box.sid);
    if (text) deliver(host, box, text);
    close();
  };
  /** The agent walked off: keep the words for next time and say so. */
  const letGo = (): void => {
    if (!box) return;
    drafts = keepDraft(drafts, box);
    if (drafts.has(box.sid)) toast(`${box.name} walked off. Your note is kept for next time.`);
    if (document.activeElement === parts.field) guard = guardAfterLetGo(performance.now());
    close();
  };
  listen(parts, () => box, (next) => (box = next), send, close);
  if (host.editor) {
    wireTip(parts, host.editor, () => box, (next) => relabel(parts, (box = next)));
    onReach((answer) => {
      const { sid, route } = answer;
      const next = withRoute(box, sid, reachRoute(route), 'panels' in answer ? answer : undefined);
      if (next !== box && next) relabel(parts, (box = next));
    });
  }
  return {
    open(who) {
      guard = null;
      box = openFor(who, routeFor(host, who), drafts);
      show(parts, box);
      if (box.route === 'finding') host.editor?.({ type: 'reach', sid: box.sid });
    },
    isOpen: () => blocksBossKeys(box),
    tick(now) {
      if (box) follow(host, parts, box, now, letGo);
    },
  };
}

function routeFor(host: TalkHost, who: Character): TalkBox['route'] {
  return pageRoute({ sid: who.sid, editor: host.editor !== null, launched: host.launched(), terminal: hasTerminal(who.sid, who.isSubagent()) });
}

function build(): Parts {
  const root = el('div', 'talk-box');
  root.setAttribute('role', 'dialog');
  root.hidden = true;
  const head = el('div', 'talk-head');
  const field = el('textarea', '');
  field.maxLength = MAX_TALK;
  field.rows = 3;
  field.spellcheck = true;
  const foot = el('div', 'talk-foot');
  const route = el('strong', '');
  foot.append(route, Object.assign(el('span', ''), { textContent: 'Shift+Enter: new line · Esc' }));
  const note = el('div', 'talk-note');
  const tip = buildTip();
  root.append(head, field, foot, note, tip);
  document.body.append(root);
  return { root, head, field, route, note, tip };
}

/** "Tip: turn on Claude Code › Use Terminal…", with Open setting and a dismiss button. */
function buildTip(): HTMLDivElement {
  const tip = el('div', 'talk-tip');
  const open = Object.assign(el('button', 'talk-tip-open'), { type: 'button', textContent: 'Open setting' });
  const dismiss = Object.assign(el('button', 'talk-tip-dismiss'), { type: 'button', textContent: '×', title: 'Don’t show this tip again' });
  dismiss.setAttribute('aria-label', 'Don’t show this tip again');
  tip.append(Object.assign(el('span', ''), { textContent: TIP_TEXT }), open, dismiss);
  // Clicking must not take focus from the text field (an empty box closes on blur).
  for (const b of [open, dismiss]) b.addEventListener('mousedown', (e) => e.preventDefault());
  return tip;
}

/** The tip's buttons ask the editor; the setting itself is only ever changed by the user. */
function wireTip(parts: Parts, editor: Editor, get: () => TalkBox | null, set: (b: TalkBox) => void): void {
  parts.tip.querySelector('.talk-tip-open')?.addEventListener('click', () => editor({ type: 'openSetting' }));
  parts.tip.querySelector('.talk-tip-dismiss')?.addEventListener('click', () => {
    const box = get();
    editor({ type: 'dismissTip' });
    if (box) set(dismissTip(box));
    parts.field.focus();
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}

function show(parts: Parts, box: TalkBox): void {
  parts.head.textContent = talkHeading(box);
  parts.root.setAttribute('aria-label', `Talk to ${box.name}`);
  relabel(parts, box);
  parts.field.value = box.text;
  parts.root.hidden = false;
  parts.field.focus();
}

/** What Enter will do, said in the footer, the placeholder and to screen readers. */
function relabel(parts: Parts, box: TalkBox): void {
  const copies = box.route === 'copy-editor' || box.route === 'copy-local';
  parts.field.setAttribute('aria-label', `Message for ${box.name}. ${routeLabel(box.route)}.`);
  parts.field.placeholder = copies ? 'Write it here; Pixel Coworkers copies it for you…' : 'Say something to this agent…';
  parts.route.textContent = routeLabel(box.route);
  const note = footerNote(box);
  parts.note.textContent = note ?? '';
  parts.note.hidden = note === null;
  parts.tip.hidden = !tipShown(box);
}

/** Keys in the field stay in the field: Enter sends, Shift+Enter adds a line, Esc closes. */
function listen(parts: Parts, get: () => TalkBox | null, set: (b: TalkBox) => void, send: () => void, close: () => void): void {
  parts.field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    const k = talkKey(e);
    if (k === 'send' || k === 'close') e.preventDefault();
    if (k === 'send') send();
    else if (k === 'close') close();
  });
  parts.field.addEventListener('keyup', (e) => e.stopPropagation());
  parts.field.addEventListener('input', () => {
    const box = get();
    if (box) set(typeInto(box, parts.field.value));
  });
  parts.field.addEventListener('blur', () => {
    if (get() && !parts.field.value.trim()) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && get()) close();
  });
  parts.root.addEventListener('pointerdown', (e) => e.stopPropagation());
}

/**
 * After the box closed by itself, the keys still being typed go nowhere (talk-guard.ts). Registered
 * before the boss's own capture listener (boss-mode.ts), so it runs first and can stop them.
 */
function guardKeys(get: () => TypingGuard | null, set: (g: TypingGuard | null) => void): void {
  window.addEventListener(
    'keydown',
    (e) => {
      const guard = get();
      if (!guard) return;
      const r = routeKey(guard, e, performance.now());
      set(r.guard);
      if (!r.swallow) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
}

/** Beside the agent (it follows them as they shift about), turned to the boss; let go once either has left. */
function follow(host: TalkHost, parts: Parts, box: TalkBox, now: number, letGo: () => void): void {
  const who = host.chars.get(box.sid);
  const boss = host.boss();
  if (!who || who.isHidden(now)) return letGo();
  const view = visibleStage(host.stage);
  const area: Area = { left: view.left + EDGE, top: view.top + EDGE, right: view.right - EDGE, bottom: view.bottom - EDGE };
  const head = onPage(host, who.x, who.y);
  const seen = head.x >= view.left && head.x <= view.right && head.y >= view.top && head.y <= view.bottom;
  if (talkLetGo(who, boss, seen)) return letGo();
  if (boss) who.lookAt(boss.x, boss.y, FACE_MS, now);
  LIFE.bossTalksTo(box.sid, now);
  const at = placeTalkBox(head, boss && onPage(host, boss.x, boss.y), { w: parts.root.offsetWidth, h: parts.root.offsetHeight }, area);
  parts.root.style.left = `${at.left}px`;
  parts.root.style.top = `${at.top}px`;
  parts.root.dataset['side'] = at.side;
  parts.root.style.setProperty('--tail', `${at.tail}px`);
}

/** A standing head over scene point (x, y), in page pixels. */
function onPage(host: TalkHost, x: number, y: number): Pt {
  const v = host.view();
  const [sx, sy] = toScreen(v, x, y, figureHeadLift(HEAD_LIFT_PX));
  const r = host.stage.getBoundingClientRect();
  return { x: r.left + sx / v.dpr, y: r.top + sy / v.dpr };
}

function deliver(host: TalkHost, box: TalkBox, text: string): void {
  host.say(text, box.name);
  host.chime();
  // The editor asks "Which terminal is … in?" by the project, which names the terminal better than a first name.
  const name = host.chars.get(box.sid)?.displayName() ?? box.name;
  if (box.route !== 'copy-local' && host.editor) return host.editor({ type: 'talk', sid: box.sid, text, name });
  navigator.clipboard.writeText(text).then(
    () => toast('Copied — paste it into the session'),
    () => toast('Could not copy: this page may not use the clipboard'),
  );
}

function toast(text: string): void {
  const note = Object.assign(el('div', 'talk-toast'), { textContent: text });
  note.setAttribute('role', 'status');
  document.body.append(note);
  setTimeout(() => note.remove(), TOAST_MS);
}
