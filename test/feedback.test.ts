import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { FEEDBACK_URL } from '../src/core/feedback';
import { feedbackControl } from '../src/web/feedback-control';

class FakeElement {
  readonly listeners: Record<string, () => void> = {};
  constructor(readonly tagName: string) {}
  addEventListener(type: string, run: () => void): void {
    this.listeners[type] = run;
  }
}

const g = globalThis as Record<string, unknown>;
const fakePage = (): void => {
  g.document = { createElement: (tag: string) => new FakeElement(tag) };
};

describe('the Feedback control', () => {
  afterEach(() => {
    delete g.document;
  });

  it('opens the issue chooser of the public repository, with nothing added to the address', () => {
    expect(FEEDBACK_URL).toBe('https://github.com/aimanmokh/pixel-coworkers/issues/new/choose');
  });

  it('is a plain link in a new tab in the browser', () => {
    fakePage();
    expect(feedbackControl(null)).toMatchObject({ tagName: 'a', href: FEEDBACK_URL, target: '_blank', rel: 'noopener noreferrer' });
  });

  it('is a button that asks the extension in the editor, sending only the message type', () => {
    fakePage();
    const sent: unknown[] = [];
    const control = feedbackControl((req) => sent.push(req)) as unknown as FakeElement;
    expect(control.tagName).toBe('button');
    control.listeners.click?.();
    expect(sent).toEqual([{ type: 'feedback' }]);
  });

  it('is offered as a command', () => {
    const { contributes } = JSON.parse(readFileSync(new URL('../extension/package.json', import.meta.url), 'utf8'));
    expect(contributes.commands).toContainEqual({ command: 'bullpen.sendFeedback', title: 'Send Feedback', category: 'Pixel Coworkers' });
  });
});
