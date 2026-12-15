import { describe, expect, it } from 'vitest';
import { FIRST_NAMES } from '../src/web/crew';
import { lookFor } from '../src/web/people/look';
import { NAME_SEX, sexOf, sexOfName } from '../src/web/anime-life/names';

describe('who is a man and who is a woman', () => {
  it('lists every name the app gives', () => {
    for (const n of FIRST_NAMES) expect(NAME_SEX[n], n).toMatch(/^[mf]$/);
  });

  it('knows who is who', () => {
    for (const n of ['Adam', 'Haris', 'Iqbal', 'Wei Jie', 'Danial']) expect(sexOfName(n), n).toBe('m');
    for (const n of ['Aisyah', 'Zara', 'Mei Ling', 'Yuki', 'Siti']) expect(sexOfName(n), n).toBe('f');
  });

  it('reads a numbered name like the name itself', () => {
    expect(sexOfName('Adam 2')).toBe('m');
    expect(sexOfName('Mei Ling 3')).toBe('f');
  });

  it('gives an unknown name the same answer every time', () => {
    expect(sexOfName('Quux')).toBe(sexOfName('Quux'));
    expect(sexOfName('constructor')).toMatch(/^[mf]$/);
  });
});

describe('a look picked by hand wins over the name', () => {
  const look = lookFor('someone', { kind: 'lead' });
  it('a scarf, bun, dress or skirt makes a woman; a beard, buzz cut or bald head a man', () => {
    expect(sexOf({ id: 'a', name: 'Adam', look, choice: { hair: 'tudung' } })).toBe('f');
    expect(sexOf({ id: 'a', name: 'Adam', look, choice: { outfit: 'skirt' } })).toBe('f');
    expect(sexOf({ id: 'a', name: 'Zara', look, choice: { extras: ['beard'] } })).toBe('m');
    expect(sexOf({ id: 'a', name: 'Zara', look, choice: { hair: 'buzz' } })).toBe('m');
  });

  it('a chosen colour alone says nothing: the name decides', () => {
    expect(sexOf({ id: 'a', name: 'Adam', look, choice: { team: 'pink' } })).toBe('m');
  });
});

it('someone without a name follows their own look', () => {
  const look = lookFor('someone');
  expect(sexOf({ id: 'x', name: null, look: { ...look, hair: 'tudung' } })).toBe('f');
  expect(sexOf({ id: 'x', name: null, look: { ...look, hair: 'buzz' } })).toBe('m');
});
