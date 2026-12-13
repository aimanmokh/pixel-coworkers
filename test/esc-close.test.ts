import { describe, expect, it } from 'vitest';
import { CLOSE_HINT, CLOSE_WINDOW_MS, closeHintShown, IDLE_ESC, pressFinalEsc } from '../src/web/editor-ui/esc-close';
import { SHEET } from '../src/web/editor-ui/shortcuts';

describe('Esc with nothing selected asks before closing the editor (1.0.1)', () => {
  it('does not close on the first press; it shows the hint', () => {
    const r = pressFinalEsc(IDLE_ESC, 1000);
    expect(r.close).toBe(false);
    expect(closeHintShown(r.state, 1000)).toBe(true);
    expect(CLOSE_HINT).toBe('Press Esc again to close the editor');
  });

  it('closes on a second press within 1.5 s', () => {
    const first = pressFinalEsc(IDLE_ESC, 1000);
    const second = pressFinalEsc(first.state, 1000 + CLOSE_WINDOW_MS - 1);
    expect(CLOSE_WINDOW_MS).toBe(1500);
    expect(second.close).toBe(true);
    expect(second.state).toEqual(IDLE_ESC);
  });

  it('resets after 1.5 s: a late second press asks again', () => {
    const first = pressFinalEsc(IDLE_ESC, 1000);
    expect(closeHintShown(first.state, 1000 + CLOSE_WINDOW_MS + 1)).toBe(false);
    const late = pressFinalEsc(first.state, 1000 + CLOSE_WINDOW_MS + 1);
    expect(late.close).toBe(false);
    expect(closeHintShown(late.state, 1000 + CLOSE_WINDOW_MS + 1)).toBe(true);
  });

  it('does not change the state it was given', () => {
    const state = IDLE_ESC;
    pressFinalEsc(state, 5);
    expect(state).toEqual(IDLE_ESC);
  });

  it('the shortcuts sheet says Esc closes on a second press', () => {
    const rows = SHEET.flatMap((g) => g.rows).filter((r) => r.keys.includes('Esc'));
    expect(rows.map((r) => r.label).join(' ')).toMatch(/twice/i);
  });
});
