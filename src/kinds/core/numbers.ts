import type { CircuitValue } from '@quantus/api';
import type { Localized } from '../../texts';
import { text } from '@sdk/text';

/** A value as the engine works it out: a LaTeX result, and the number and unit if known. */
export type Expected = Pick<CircuitValue, 'result' | 'value' | 'unit'>;

/**
 * A value as the solution shows it: four significant digits, with the decimal comma in German,
 * LaTeX; the exact result where there is no number.
 */
export function rounded(value: Expected | null, language: string): string | null {
  if (!value?.value || !value.unit) return value?.result ?? null;
  const number = Number(Number(value.value).toPrecision(4)).toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 6 });
  // Quantus names units in Unicode: kΩ, µA.
  // A plain number has the unit 1, which is not written.
  if (value.unit === '1') return number.replace(',', '{,}');
  const unit = value.unit.replace(/Ω/g, '\\Omega ').replace(/[µμ]/g, '\\mu ');
  return `${number.replace(',', '{,}')}\\,\\mathrm{${unit}}`;
}

/** An answer as learners type it, made readable for Quantus: `0,05` and `3e-3`. */
export const normalized = (answer: string) =>
  answer
    .trim()
    // Quantus writes a decimal comma `0{,}05`.
    .replace(/(\d),(\d)/g, '$1{,}$2')
    .replace(/(\d)[eE]([+-]?\d+)/g, '$1\\cdot 10^{$2}')
    // A unit squared or cubed as a keyboard writes it, and as Quantus names it: `cm³`.
    .replace(/²/g, '^{2}')
    .replace(/³/g, '^{3}');

/**
 * An amount of money as a plain number of euros: `12,50 €` as `12,50`, `35 ct` as `\frac{35}{100}`;
 * a price per unit as the euros per unit, `0,09 €/min` and `0{,}09\,\frac{\text{€}}{\mathrm{min}}`
 * as `0,09`. Quantus knows no currency.
 */
export function euros(answer: string): string {
  const sign = '(€|eur|euros?|ct|cents?)';
  const plain = answer
    .replace(/\\euro\b/g, '€')
    .replace(/\\(?:text|mathrm)\{\s*([^{}]*?)\s*\}/g, '$1')
    // Per unit: the unit after the sign goes.
    .replace(new RegExp(`\\\\[dt]?frac\\{\\s*${sign}\\s*\\}\\{(?:[^{}]|\\{[^{}]*\\})*\\}`, 'i'), '$1')
    .replace(new RegExp(`${sign}\\s*(?:/|\\bper\\b|\\bpro\\b|\\bje\\b).*$`, 'i'), '$1')
    .replace(/\\[,;: ]|~/g, ' ');
  const match = /^\s*(.*?)\s*(€|eur|euros?|ct|cents?)?\s*$/i.exec(plain);
  if (!match) return answer;
  const [, amount, unit = ''] = match;
  return /^(ct|cents?)$/i.test(unit) ? `\\frac{${amount}}{100}` : amount;
}

/** The number an answer starts with, and how many significant digits it was given to. */
export function leadingNumber(answer: string): { value: number; digits: number } | null {
  const match = /^\s*[+-]?(\d*)(?:[.,](\d+))?(?:[eE]([+-]?\d+))?/.exec(answer);
  if (!match || !(match[1] || match[2])) return null;
  const [, whole = '', fraction = '', exponent = '0'] = match;
  let digits = (whole + fraction).replace(/^0+/, '');
  // Without a fraction, trailing zeros of a whole number do not count: 70 is one digit.
  if (!fraction) digits = digits.replace(/0+$/, '');
  return { value: Number(`${whole || '0'}.${fraction || '0'}e${exponent}`), digits: Math.max(1, digits.length) };
}

export const significant = (x: number, digits: number) => Number(x.toPrecision(digits));

/** A value as a learner types it: six significant digits and the unit, `2.5 A`, `4.7 kΩ`. */
export function typedValue(value: Expected | null): string | null {
  if (!value?.value) return null;
  const number = String(Number(Number(value.value).toPrecision(6)));
  return !value.unit || value.unit === '1' ? number : `${number} ${value.unit}`;
}

/** A value of the text in `language`, LaTeX. */
export const localValue = (value: string | Localized, language: string) => (typeof value === 'string' ? value : text(value, language));

/** A value of the text as the engine reads it: the English form, with a decimal point. */
export const plainValue = (value: string | Localized) => (typeof value === 'string' ? value : (value.en ?? value.de ?? '').replace(/\{,\}/g, '.'));
