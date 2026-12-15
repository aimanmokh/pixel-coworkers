import { FEEDBACK_URL } from '../core/feedback';
import type { Editor } from './editor';

const LABEL = 'Send feedback';
const TITLE = 'Opens GitHub in your browser. Nothing is sent from Pixel Coworkers.';

/** A link in a browser tab; in the editor, a button that asks the extension to open the same fixed page. */
export function feedbackControl(editor: Editor | null): HTMLElement {
  const look = { className: 'scene-feedback', textContent: LABEL, title: TITLE };
  if (!editor) return Object.assign(document.createElement('a'), look, { href: FEEDBACK_URL, target: '_blank', rel: 'noopener noreferrer' });
  const button = Object.assign(document.createElement('button'), look, { type: 'button' });
  button.addEventListener('click', () => editor({ type: 'feedback' }));
  return button;
}
