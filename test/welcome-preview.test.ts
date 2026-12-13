import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TemplateId } from '../src/core/templates';
import { previewGate } from '../src/web/welcome/welcome-preview';

function setup() {
  const log: string[] = [];
  const gate = previewGate({ show: (id: TemplateId) => log.push(`show ${id}`), restore: () => log.push('restore') }, 300);
  return { log, gate };
}

describe('welcome: live preview', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('shows a template only after the pointer rests on it', () => {
    const { log, gate } = setup();
    gate.want('small-studio');
    vi.advanceTimersByTime(299);
    expect(log).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(log).toEqual(['show small-studio']);
  });

  it('applies a sweep across the cards once, for the card it ends on', () => {
    const { log, gate } = setup();
    for (const id of ['bullpen', 'small-studio', 'big-open-office'] as const) {
      gate.want(id);
      vi.advanceTimersByTime(120);
    }
    vi.advanceTimersByTime(300);
    expect(log).toEqual(['show big-open-office']);
  });

  it('does not apply the same template twice (focus and hover on one card)', () => {
    const { log, gate } = setup();
    gate.want('small-studio');
    vi.advanceTimersByTime(300);
    gate.want('small-studio');
    vi.advanceTimersByTime(300);
    expect(log).toEqual(['show small-studio']);
  });

  it('restores the saved office only when something was previewed', () => {
    const { log, gate } = setup();
    gate.want(null);
    gate.want('small-studio');
    gate.want(null);
    vi.advanceTimersByTime(300);
    expect(log).toEqual([]);
    gate.want('small-studio');
    vi.advanceTimersByTime(300);
    gate.want(null);
    gate.want(null);
    expect(log).toEqual(['show small-studio', 'restore']);
  });

  it('forgets the preview once the office was reloaded anyway (no second reload after a pick)', () => {
    const { log, gate } = setup();
    gate.want('small-studio');
    vi.advanceTimersByTime(300);
    gate.settle();
    gate.want(null);
    expect(log).toEqual(['show small-studio']);
  });
});
