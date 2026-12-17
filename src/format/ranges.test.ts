// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { E_SERIES, looksLikeRange, parseRange, rangeIssues, rangeValues, siNumber } from './ranges';
import { loadYaml } from './yaml';

const values = (text: string) => rangeValues(parseRange(text));

describe('compact ranges', () => {
  it('reads whole numbers, steps and decimals, each value exactly', () => {
    expect(values('1..4')).toEqual([1, 2, 3, 4]);
    expect(values('1..4 step 0.5')).toEqual([1, 1.5, 2, 2.5, 3, 3.5, 4]);
    expect(values('0.002..0.005 step 0.001')).toEqual([0.002, 0.003, 0.004, 0.005]);
    expect(values('2.5..5.5 step 0.1')).toContain(3.3);
    expect(values('-40..-5')).toHaveLength(36);
    expect(values('5..5')).toEqual([5]);
  });

  it('reads SI prefixes on the bounds, never a unit', () => {
    expect(siNumber('10k')).toBe(10_000);
    expect(siNumber('4.7M')).toBe(4_700_000);
    expect(siNumber('2.2m')).toBe(0.0022);
    expect(siNumber('100µ')).toBe(0.0001);
    expect(values('1k..3k step 500')).toEqual([1000, 1500, 2000, 2500, 3000]);
    expect(() => parseRange('1V..4V')).toThrow(/not a range/);
  });

  it('reads E-series over several decades', () => {
    expect(values('E12(100..10k)')).toHaveLength(25);
    expect(values('E12(100..1k)').slice(0, 4)).toEqual([100, 120, 150, 180]);
    expect(values('E6(0.47..2.2)')).toEqual([0.47, 0.68, 1, 1.5, 2.2]);
    expect(values('E24(1k..1.2k)')).toEqual([1000, 1100, 1200]);
    expect(values('E96(1k..1.05k)')).toEqual([1000, 1020, 1050]);
    for (const [name, size] of [['E6', 6], ['E12', 12], ['E24', 24], ['E48', 48], ['E96', 96]] as const) expect(E_SERIES[name]).toHaveLength(size);
  });

  it('refuses bounds out of order, a step that does not divide the span, and empty series', () => {
    expect(() => parseRange('4..1')).toThrow(/not in order/);
    expect(() => parseRange('1..4 step 0.7')).toThrow(/does not divide/);
    expect(() => parseRange('1..2 step 0')).toThrow(/greater than 0/);
    expect(() => parseRange('E12(5.7..5.8)')).toThrow(/no value/);
    expect(() => parseRange('E13(1..10)')).toThrow(/E-series/);
    expect(() => parseRange('E12(10..1)')).toThrow(/not in order/);
  });

  it('tells a range from a name, an expression and a word', () => {
    expect(['1..4', '0.5..2 step 0.5', 'E12(1k..10k)', '10k..20k'].every(looksLikeRange)).toBe(true);
    expect(['scenario.current', 'u / i', 'top', 'U = R \\cdot I'].some(looksLikeRange)).toBe(false);
  });

  it('lists every range of a file that is not one, with its line', () => {
    const loaded = loadYaml('scenarios:\n  a: { current: 1..4 step 0.5 }\n  b: { current: 1..4 step 0.7 }\nvalues:\n  r: { draw: E12(1k..100) }\n  u: { pick: scenario.voltages }\n', 'lessons/x.yaml');
    expect(rangeIssues(loaded, 'lessons/x.yaml')).toEqual([
      { file: 'lessons/x.yaml', line: 3, message: expect.stringContaining('does not divide') },
      { file: 'lessons/x.yaml', line: 5, message: expect.stringContaining('not in order') },
    ]);
  });
});
