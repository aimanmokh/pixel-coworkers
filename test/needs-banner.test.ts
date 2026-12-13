import { describe, expect, it } from 'vitest';
import { needsBannerText } from '../src/web/needs-banner';

describe('the needs-you banner (F06)', () => {
  it('is empty when nobody waits', () => {
    expect(needsBannerText([])).toBe('');
  });

  it('names one person', () => {
    expect(needsBannerText(['Haris'])).toBe('Haris needs you');
  });

  it('names the first and counts the rest', () => {
    expect(needsBannerText(['Haris', 'Mina', 'Adam'])).toBe('Haris + 2 more need you');
  });
});
