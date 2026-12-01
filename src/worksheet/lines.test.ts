import { describe, expect, it } from 'vitest';
import { askedName, judgeAsked, letterOf, plainName, splitLine } from './lines';

describe('typed lines', () => {
  it('splits a line at its one = outside braces', () => {
    expect(splitLine('U_q = 10\\,\\mathrm{V}')).toEqual({ name: 'U_q', value: '10\\,\\mathrm{V}' });
    expect(splitLine('U_{\\mathrm{Kl}}=11{,}5\\,\\mathrm{V}')).toEqual({ name: 'U_{\\mathrm{Kl}}', value: '11{,}5\\,\\mathrm{V}' });
    expect(splitLine('10\\,\\mathrm{V}')).toBeNull();
    expect(splitLine('U = 1 = 2')).toBeNull();
    expect(splitLine('U = ')).toBeNull();
    expect(splitLine('2U = 3V')).toBeNull();
  });

  it('compares names however they are typed', () => {
    expect(plainName('U_{\\mathrm{Kl}}')).toBe('U_Kl');
    expect(plainName('U_{Kl}')).toBe('U_Kl');
    expect(letterOf('R_{i}')).toBe('R');
    expect(letterOf('I')).toBe('I');
  });
});

describe('A28 Gesucht', () => {
  const asked = [
    { id: 'i', symbol: 'I' },
    { id: 'p', symbol: 'P_L', names: ['P_L', 'P_a'] },
  ];

  it('reads a name, with or without = ?', () => {
    expect(askedName('I')).toBe('I');
    expect(askedName('I = ?')).toBe('I');
    expect(askedName('P_{L}=\\,?')).toBe('P_{L}');
    expect(askedName('I=')).toBe('I');
    expect(askedName('I = 3A')).toBeNull();
  });

  it('takes every quantity asked', () => {
    expect(judgeAsked(asked, ['P_a = ?', 'I'])).toEqual({ kind: 'right', names: { p: 'P_a', i: 'I' } });
  });

  it('says how many are missing', () => {
    expect(judgeAsked(asked, ['I', ''])).toEqual({ kind: 'lines', problems: [{ key: 'missingAsked', n: 1 }], wrong: [] });
  });

  it('warns about another index and about one not asked', () => {
    expect(judgeAsked(asked, ['I', 'P_{\\mathrm{Last}}', 'R'])).toEqual({
      kind: 'right',
      warnings: [
        { kind: 'otherName', name: 'P_{\\mathrm{Last}}', usual: 'P_L' },
        { kind: 'extra', name: 'R' },
      ],
      names: { i: 'I', p: 'P_{\\mathrm{Last}}' },
    });
  });

  it('marks a name twice and a line that names nothing', () => {
    expect(judgeAsked(asked, ['I', 'I', 'P_L'])).toEqual({ kind: 'lines', problems: [{ key: 'twice' }], wrong: ['0', '1'] });
    expect(judgeAsked(asked, ['I', 'P_L', '3 + 4'])).toEqual({ kind: 'lines', problems: [{ key: 'unreadableAsked' }], wrong: ['2'] });
  });
});
