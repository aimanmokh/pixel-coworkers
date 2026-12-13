/**
 * What the boss says to an agent from the office (Walk as Boss, E: talk), checked the same way in
 * the page and the editor: plain text only, newlines kept, every other control character dropped,
 * and never more than MAX_TALK characters. The words are typed into a session's terminal as input
 * to Claude Code, never run as a command.
 */

export const MAX_TALK = 2000;

/** C0 controls except newline, DEL and C1 controls: escapes, bells, NULs, tabs. */
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g;
const LINE_BREAK = /\r\n?/g;

/** The text to deliver, or null when it is not a string, is empty once cleaned, or is too long. */
export function cleanTalk(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > MAX_TALK) return null;
  const text = raw.replace(LINE_BREAK, '\n').replace(CONTROL, '').trim();
  return text ? text : null;
}

export type TalkRoute = 'send' | 'copy';

/** Typed into the terminal only when Bullpen launched it for this session; copied otherwise. */
export function talkRoute(sid: string, launched: ReadonlySet<string>): TalkRoute {
  return launched.has(sid) ? 'send' : 'copy';
}

const PASTE_START = '\u001b[200~';
const PASTE_END = '\u001b[201~';

/**
 * What goes into the terminal before Enter. Several lines go in as one bracketed paste, so the
 * terminal's newlines stay inside the message instead of each one submitting a line.
 */
export function terminalText(text: string): string {
  return text.includes('\n') ? `${PASTE_START}${text}${PASTE_END}` : text;
}
