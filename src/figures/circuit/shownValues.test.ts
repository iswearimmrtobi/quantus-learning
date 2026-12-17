import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { isPlain, shownValue } from './shownValues';
import { loadEngineForTests } from '../../test/engine';

beforeAll(loadEngineForTests);

/** What the figure shows for `latex`, as `shownValues` works it out. */
async function shown(latex: string, language = 'de') {
  const c = await api.evaluate(latex);
  return shownValue(Number(c.value), c.unit, c.unitLatex, language);
}

describe('values in the figure', () => {
  it('shows values written plainly as they are', () => {
    for (const latex of ['4.7k\\Omega', '12V', '0.25A', '230\\,\\mathrm{V}', '2{,}5\\,\\mathrm{W}', '10\\mu F']) expect(isPlain(latex), latex).toBe(true);
  });

  it('works out fractions, products and long decimals', () => {
    for (const latex of ['\\frac{12}{2}\\Omega', '\\frac{1V}{1A}', '2\\cdot 6\\Omega', '1.2345\\Omega', '\\frac{(230V)^2}{2000W}']) expect(isPlain(latex), latex).toBe(false);
  });

  it('shows a number with two decimals at most and its unit, with a prefix', async () => {
    expect(await shown('\\frac{12}{2}\\Omega')).toBe('6\\,\\mathrm{\\Omega }');
    expect(await shown('\\frac{1V}{1A}')).toBe('1\\,\\mathrm{\\Omega }');
    expect(await shown('\\frac{12}{7}V')).toBe('1{,}71\\,\\mathrm{V}');
    expect(await shown('\\frac{12}{7}V', 'en')).toBe('1.71\\,\\mathrm{V}');
    expect(await shown('\\frac{1}{\\frac{1}{\\frac{3.3\\cdot 10000}{8.7}} - \\frac{1}{47000}}\\Omega')).toBe('4{,}13\\,\\mathrm{k\\Omega}');
    expect(await shown('\\frac{1}{300}A')).toBe('3{,}33\\,\\mathrm{mA}');
  });
});
