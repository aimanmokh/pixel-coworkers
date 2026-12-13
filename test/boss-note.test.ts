import { describe, expect, it } from 'vitest';
import { noteFor, noteBubble } from '../src/web/boss-note';

const zara = { firstName: () => 'Zara', displayName: () => 'growth-plan' };

describe('boss note bubble', () => {
  it('is addressed to the agent by first name, not by project', () => {
    const bubble = noteBubble(noteFor('ship it', zara, 1000));
    expect(bubble.title).toBe('YOU → ZARA');
    expect(bubble.title).not.toContain('GROWTH');
  });

  it('stays up longer for longer notes, capped at 9 s', () => {
    expect(noteFor('hi', zara, 0).until).toBe(2500 + 2 * 45);
    expect(noteFor('x'.repeat(500), zara, 0).until).toBe(9000);
  });

  it('shortens a very long name', () => {
    const long = { firstName: () => 'Bartholomew-Alexander-Smith' };
    expect(noteBubble(noteFor('hi', long, 0)).title).toBe('YOU → BARTHOLOMEW-ALEXANDER…');
  });
});
