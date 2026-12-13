import { describe, expect, it } from 'vitest';
import {
  clipboardToRestore,
  FOCUS_COMMAND,
  focusConfirmed,
  isClaudePanelView,
  outcomeMessage,
  PASTE_COMMAND,
  pasteIntoPanel,
  RESTORE_MS,
  tipVisible,
  type FocusState,
  type PasteDeps,
} from '../src/server/panel-paste';

const FOCUSED: FocusState = { windowFocused: true, activeWebview: 'mainThreadWebview-claudeVSCodePanel', textEditorActive: false, disturbed: false };

describe('recognising the Claude Code chat panel tab', () => {
  it('accepts the panel view type, with or without the editor prefix', () => {
    expect(isClaudePanelView('claudeVSCodePanel')).toBe(true);
    expect(isClaudePanelView('mainThreadWebview-claudeVSCodePanel')).toBe(true);
  });

  it('rejects every other view', () => {
    expect(isClaudePanelView(null)).toBe(false);
    expect(isClaudePanelView('mainThreadWebview-bullpen')).toBe(false);
    expect(isClaudePanelView('claudeVSCodePanelX')).toBe(false);
    expect(isClaudePanelView('evil-claudeVSCodePanel')).toBe(false);
  });
});

describe('confirming focus before pasting', () => {
  it('confirms when the window is focused and the active editor tab is the Claude panel', () => {
    expect(focusConfirmed(FOCUSED)).toBe(true);
  });

  it('refuses when a text editor is active, another tab is active, the window is in the background, or focus moved meanwhile', () => {
    expect(focusConfirmed({ ...FOCUSED, textEditorActive: true })).toBe(false);
    expect(focusConfirmed({ ...FOCUSED, activeWebview: null })).toBe(false);
    expect(focusConfirmed({ ...FOCUSED, activeWebview: 'mainThreadWebview-bullpen' })).toBe(false);
    expect(focusConfirmed({ ...FOCUSED, windowFocused: false })).toBe(false);
    expect(focusConfirmed({ ...FOCUSED, disturbed: true })).toBe(false);
  });
});

describe('restoring the clipboard', () => {
  it('puts back what was there when the clipboard still holds the message', () => {
    expect(clipboardToRestore('old', 'hi', 'hi')).toBe('old');
  });

  it('leaves it when the user copied something since, nothing was saved, or nothing changes', () => {
    expect(clipboardToRestore('old', 'hi', 'new')).toBeNull();
    expect(clipboardToRestore(null, 'hi', 'hi')).toBeNull();
    expect(clipboardToRestore('hi', 'hi', 'hi')).toBeNull();
  });
});

interface Fake extends PasteDeps {
  readonly log: string[];
  clip: string;
  state: FocusState;
  readonly timers: { ms: number; fn: () => Promise<void> | void }[];
}

function fake(over: Partial<PasteDeps> = {}): Fake {
  const f: Fake = {
    log: [],
    clip: 'old',
    state: FOCUSED,
    timers: [],
    hasCommand: async (id) => id === FOCUS_COMMAND,
    run: async (id) => {
      f.log.push(`run:${id}`);
    },
    readClipboard: async () => f.clip,
    writeClipboard: async (t) => {
      f.log.push('write');
      f.clip = t;
    },
    useTerminal: () => false,
    focusState: () => f.state,
    wait: async () => undefined,
    later: (ms, fn) => {
      f.timers.push({ ms, fn });
    },
    ...over,
  };
  return f;
}

describe('the paste plan', () => {
  it('copies, focuses the panel input, confirms focus, pastes, and restores the clipboard later', async () => {
    const f = fake();
    expect(await pasteIntoPanel('hi', f)).toBe('pasted');
    expect(f.log).toEqual(['write', `run:${FOCUS_COMMAND}`, `run:${PASTE_COMMAND}`]);
    expect(f.timers.map((t) => t.ms)).toEqual([RESTORE_MS]);
    await f.timers[0]!.fn();
    expect(f.clip).toBe('old');
  });

  it('does not restore when the user copied something new meanwhile', async () => {
    const f = fake();
    await pasteIntoPanel('hi', f);
    f.clip = 'mine';
    await f.timers[0]!.fn();
    expect(f.clip).toBe('mine');
  });

  it('only copies when the focus command is missing', async () => {
    const f = fake({ hasCommand: async () => false });
    expect(await pasteIntoPanel('hi', f)).toBe('copied');
    expect(f.log).toEqual(['write']);
    expect(f.clip).toBe('hi');
    expect(f.timers).toEqual([]);
  });

  it('only copies when Claude Code runs in terminals (its panel commands do not apply)', async () => {
    const f = fake({ useTerminal: () => true });
    expect(await pasteIntoPanel('hi', f)).toBe('copied');
    expect(f.log).toEqual(['write']);
  });

  it('stops after focusing, keeping the message on the clipboard, when focus cannot be confirmed', async () => {
    const f = fake();
    f.state = { ...FOCUSED, textEditorActive: true };
    expect(await pasteIntoPanel('hi', f)).toBe('focused');
    expect(f.log).toEqual(['write', `run:${FOCUS_COMMAND}`]);
    expect(f.clip).toBe('hi');
    expect(f.timers).toEqual([]);
  });

  it('only copies when the focus command fails', async () => {
    const f = fake({
      run: async () => {
        throw new Error('no view');
      },
    });
    expect(await pasteIntoPanel('hi', f)).toBe('copied');
    expect(f.clip).toBe('hi');
  });

  it('keeps the message on the clipboard when pasting fails', async () => {
    const f = fake();
    f.run = async (id) => {
      if (id === PASTE_COMMAND) throw new Error('nope');
    };
    expect(await pasteIntoPanel('hi', f)).toBe('focused');
    expect(f.clip).toBe('hi');
    expect(f.timers).toEqual([]);
  });

  it('fails without focusing when the clipboard cannot be written', async () => {
    const f = fake({
      writeClipboard: async () => {
        throw new Error('denied');
      },
    });
    expect(await pasteIntoPanel('hi', f)).toBe('failed');
    expect(f.log).toEqual([]);
  });

  it('still pastes when the old clipboard cannot be read, but restores nothing', async () => {
    const f = fake({
      readClipboard: async () => {
        throw new Error('denied');
      },
    });
    expect(await pasteIntoPanel('hi', f)).toBe('pasted');
    expect(f.timers).toEqual([]);
  });
});

describe('what the user is told', () => {
  it('says what to do next for each outcome, never the message itself', () => {
    expect(outcomeMessage('pasted', false)).toBe('Pasted into the Claude panel — press Enter to send.');
    expect(outcomeMessage('focused', false)).toBe('Copied — press Ctrl+V, then Enter in the Claude panel.');
    expect(outcomeMessage('focused', true)).toBe('Copied — press Cmd+V, then Enter in the Claude panel.');
    expect(outcomeMessage('copied', false)).toBe('Copied — paste it into the Claude panel, then press Enter.');
    expect(outcomeMessage('failed', false)).toBe('Could not copy the message to the clipboard.');
  });
});

describe('the Use Terminal tip', () => {
  it('shows for a panel session until dismissed', () => {
    expect(tipVisible('paste', false)).toBe(true);
    expect(tipVisible('paste', true)).toBe(false);
  });

  it('never shows for other routes', () => {
    expect(tipVisible('send', false)).toBe(false);
    expect(tipVisible('pick', false)).toBe(false);
    expect(tipVisible('copy', false)).toBe(false);
  });
});
