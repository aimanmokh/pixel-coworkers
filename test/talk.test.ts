import { describe, expect, it } from 'vitest';
import { cleanTalk, MAX_TALK, talkRoute, terminalText } from '../src/core/talk';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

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
  it('sends only to a terminal Bullpen launched for that session; everything else is copied', () => {
    const launched = new Set([SID]);
    expect(talkRoute(SID, launched)).toBe('send');
    expect(talkRoute('1f6c2a9e-4b1d-4c7e-9a2f-1234567890ab', launched)).toBe('copy');
    expect(talkRoute(SID, new Set())).toBe('copy');
  });

  it('types one line as is, and pastes several lines in one go so the first newline does not submit early', () => {
    expect(terminalText('run the tests')).toBe('run the tests');
    expect(terminalText('one\ntwo')).toBe('\u001b[200~one\ntwo\u001b[201~');
  });
});
