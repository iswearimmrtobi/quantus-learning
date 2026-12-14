import { describe, expect, it } from 'vitest';
import { columns, writeNumber, wordBits, bitsValue } from '@sdk/bits';
import { and, canonicalDnf, cyclic, essentials, functionOf, implies, latex, minimalCover, multipliedOut, nandForm, minimalForm, not, or, parse, primes, qmcRounds, randomFunction, tableOf, v, xor } from '@sdk/logic';
import { Random } from '@sdk/random';

const [c, b, a] = ['c', 'b', 'a'].map(v);
const INPUTS = ['c', 'b', 'a'];

describe('expressions', () => {
  it('are written with only the brackets the parser needs', () => {
    expect(latex(or(and(c, b), and(not(c), a)))).toBe('c \\land b \\lor \\lnot c \\land a');
    expect(latex(and(or(c, b), a))).toBe('(c \\lor b) \\land a');
    expect(latex(or(and(c, b), a), 'technical')).toBe('c \\cdot b + a');
    expect(latex(not(and(c, b)))).toBe('\\overline{c \\land b}');
    expect(latex(xor(a, and(b, c)))).toBe('a \\oplus (b \\land c)');
    expect(latex(implies(a, b))).toBe('a \\rightarrow b');
  });

  it('give their truth table, row i the number i', () => {
    expect(tableOf(and(c, not(a)), INPUTS)).toEqual(['0', '0', '0', '0', '1', '0', '1', '0']);
  });
});

describe('reading', () => {
  const [c, b, a] = ['c', 'b', 'a'].map(v);

  it('binds NOT, then AND, then OR, and the implication loosest', () => {
    expect(tableOf(parse('c \\lor b \\land a'), ['c', 'b', 'a'])).toEqual(tableOf(or(c, and(b, a)), ['c', 'b', 'a']));
    expect(tableOf(parse('\\lnot c \\land b'), ['c', 'b', 'a'])).toEqual(tableOf(and(not(c), b), ['c', 'b', 'a']));
    expect(tableOf(parse('c \\rightarrow b \\lor a'), ['c', 'b', 'a'])).toEqual(tableOf(implies(c, or(b, a)), ['c', 'b', 'a']));
  });

  it('reads what latex writes, in both notations', () => {
    const e = or(and(c, not(b)), not(or(b, a)), xor(c, a));
    for (const notation of ['logic', 'technical'] as const) expect(tableOf(parse(latex(e, notation)), ['c', 'b', 'a'])).toEqual(tableOf(e, ['c', 'b', 'a']));
  });

  it('reads brackets, bars and indexed names', () => {
    expect(parse('\\overline{x_{1} + x_2} \\cdot \\left( 1 \\right)')).toEqual(and(not(or(v('x_1'), v('x_2'))), { op: 'const', value: true }));
  });
});

describe('multiplying out', () => {
  it('gives a DNF and a KNF of the same function, contradictions dropped', () => {
    const e = parse('(c \\lor \\lnot b) \\land (b \\lor a) \\land \\overline{c \\land a}');
    const inputs = ['c', 'b', 'a'];
    expect(tableOf(multipliedOut(e), inputs)).toEqual(tableOf(e, inputs));
    expect(tableOf(multipliedOut(e, 'knf'), inputs)).toEqual(tableOf(e, inputs));
    expect(latex(multipliedOut(parse('(c \\lor b) \\land \\lnot c')))).toBe('b \\land \\lnot c');
  });
});

describe('minimising', () => {
  // The minterms 1, 3, 6, 7: c b + ¬c a, and b a a prime that is not essential.
  const f = functionOf(or(and(c, b), and(not(c), a)), INPUTS);

  it('finds the primes, the essential ones and a minimal cover', () => {
    expect(primes(f).sort()).toEqual(['0-1', '-11', '11-'].sort());
    expect(essentials(f).sort()).toEqual(['0-1', '11-']);
    expect(minimalCover(f)).toEqual(['0-1', '11-']);
    expect(latex(minimalForm(f))).toBe('\\lnot c \\land a \\lor c \\land b');
    expect(qmcRounds(f)[0].terms.map((t) => t.pattern)).toEqual(['001', '011', '110', '111']);
  });

  it('keeps the function in its canonical and NAND forms', () => {
    expect(tableOf(canonicalDnf(f), INPUTS)).toEqual(f.values);
    expect(tableOf(nandForm(minimalForm(f)), INPUTS)).toEqual(f.values);
  });

  it('draws a cyclic function when asked', () => {
    const g = randomFunction(new Random('1'), { inputs: INPUTS, cyclic: true });
    expect(cyclic(g)).toBe(true);
  });
});

describe('numbers', () => {
  it('are written as Basis-N writes them', () => {
    expect(writeNumber(-3, { base: 2, width: 4, representation: 'twosComplement' })).toBe('1101');
    expect(writeNumber(255, { base: 16, width: 8, representation: 'unsigned' })).toBe('FF');
    expect(wordBits(-3, 4, 'signMagnitude')).toBe('1011');
    expect(wordBits(-3, 4, 'onesComplement')).toBe('1100');
    expect(wordBits(5, 3, 'gray')).toBe('111');
    expect(bitsValue('111', 'gray')).toBe(5n);
    expect(wordBits(42, 8, 'bcd')).toBe('01000010');
  });

  it('are added column by column with their carries and flags', () => {
    expect(columns('0110', '0011', 'add', 4)).toEqual({ carries: '1100', result: '1001', c: false, v: true });
    expect(columns('0011', '0101', 'subtract', 4)).toMatchObject({ result: '1110', c: true, v: false });
  });
});
