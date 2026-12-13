import { describe, expect, it } from 'vitest';
import { cleanTalk, MAX_TALK, terminalText } from '../src/core/talk';

describe('what the boss says to an agent', () => {
  it('keeps plain text and newlines, trimmed', () => {
    expect(cleanTalk('  fix the tests\nthen push  ')).toBe('fix the tests\nthen push');
    expect(cleanTalk('a\r\nb')).toBe('a\nb');
  });

  it('strips control characters other than newline (escapes, NUL, bell, tabs, C1)', () => {
    expect(cleanTalk('hi\u001b[31m there\u0000\u0007\t!\u009b')).toBe('hi[31m there!');
    expect(cleanTalk('a\rb')).toBe('a\nb');
  });

  it('refuses anything that is not a non-empty string within the limit', () => {
    expect(cleanTalk(42)).toBeNull();
    expect(cleanTalk(null)).toBeNull();
    expect(cleanTalk({ text: 'hi' })).toBeNull();
    expect(cleanTalk('   \n ')).toBeNull();
    expect(cleanTalk('\u001b\u0000')).toBeNull();
    expect(cleanTalk('x'.repeat(MAX_TALK))).toHaveLength(MAX_TALK);
    expect(cleanTalk('x'.repeat(MAX_TALK + 1))).toBeNull();
  });
});

describe('where the words go', () => {
  it('types one line as is, and pastes several lines in one go so the first newline does not submit early', () => {
    expect(terminalText('run the tests')).toBe('run the tests');
    expect(terminalText('one\ntwo')).toBe('\u001b[200~one\ntwo\u001b[201~');
  });
});
