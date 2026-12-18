import type { NumberValue } from './values';

/**
 * Numbers and units as a text shows them, LaTeX, per language (spec/lesson.md § Units and money):
 * at most four significant digits unless a value's `digits` says otherwise, a decimal comma in
 * German, an SI prefix chosen for volts, amperes, ohms and watts, money with two decimals.
 */

/** Units the app writes with a prefix of its own choosing: 4700 Ω as 4.7 kΩ. */
const PREFIXED = ['V', 'A', 'Ω', 'W'];

const PREFIXES: [number, string][] = [
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
  [1e-9, 'n'],
];

/** `x` to `digits` significant digits, without the noise of binary fractions. */
export const significant = (x: number, digits: number) => (x === 0 ? 0 : Number(x.toPrecision(digits)));

/** A plain number as text, without an exponent for the sizes a sheet has. */
export function plainString(x: number): string {
  if (Number.isInteger(x) && Math.abs(x) < 1e21) return x.toFixed(0);
  const text = String(x);
  if (!/e/.test(text)) return text;
  // Small numbers: as many decimals as their digits need.
  const decimals = Math.min(20, Math.max(0, -Math.floor(Math.log10(Math.abs(x))) + 15));
  return x.toFixed(decimals).replace(/\.?0+$/, '');
}

/** A number in a language: `2{,}5` in German. */
export const localNumber = (text: string, language: string) => (language === 'de' ? text.replace('.', '{,}') : text);

/** A plain number as a text shows it: four significant digits, or `digits`. */
export const numberTex = (x: number, language: string, digits = 4) => localNumber(plainString(significant(x, digits)), language);

/** Whether `unit` is money: euros, cents, or a price per unit (`€/kWh`). */
export const isMoney = (unit: string | undefined) => !!unit && (unit === '€' || unit === 'ct' || unit.startsWith('€/'));

/** A unit as LaTeX, as Quantus reads it written (`Ω*mm^2/m`, `km/h`, `°C`, `%`, `€/kWh`). */
export function unitTex(unit: string): string {
  if (unit === '%') return '\\%';
  if (unit === '€') return '\\text{€}';
  if (unit.startsWith('€/')) return `\\tfrac{\\text{€}}{${unitTex(unit.slice(2))}}`;
  if (unit === '°C') return '{}^{\\circ}\\mathrm{C}';
  const body = unit
    .replace(/\^(-?\d+)/g, '^{$1}')
    .replace(/\*/g, '\\cdot ')
    .replace(/Ω/g, '\\Omega ')
    .replace(/µ/g, '\\mu ')
    .replace(/\s+(?=[}^/]|$)/g, '');
  return `\\mathrm{${body}}`;
}

/** The number in front of the prefix, and the prefix: 4700 Ω as 4.7 and k. */
function prefixed(value: number, unit: string): [number, string] {
  if (!PREFIXED.includes(unit) || value === 0) return [value, ''];
  const [factor, prefix] = PREFIXES.find(([f]) => Math.abs(value) >= f * 0.9999995) ?? PREFIXES[PREFIXES.length - 1];
  return [value / factor, prefix];
}

/** Money as a text shows it: euros with two decimals, a price per unit with at least two. */
function moneyTex(value: number, unit: string, language: string): string {
  if (unit === 'ct') return `${localNumber(plainString(significant(value, 6)), language)}\\,\\mathrm{ct}`;
  const decimals = Math.max(2, (plainString(significant(value, 6)).split('.')[1] ?? '').length);
  return `${localNumber(value.toFixed(unit === '€' ? 2 : decimals), language)}\\,${unitTex(unit)}`;
}

/** A value with its unit, LaTeX without dollars: `4{,}7\,\mathrm{k\Omega}`, `2{,}60\,\text{€}`, `5\,\%`. */
export function valueTex(v: NumberValue, language: string): string {
  const digits = v.digits ?? 4;
  if (!v.unit) return numberTex(v.value, language, digits);
  if (isMoney(v.unit)) return moneyTex(v.value, v.unit, language);
  if (v.unit === '%') return `${numberTex(v.value * 100, language, digits)}\\,\\%`;
  const [n, prefix] = prefixed(v.value, v.unit);
  const unit = v.unitTex ?? unitTex(prefix + v.unit);
  return `${numberTex(n, language, digits)}\\,${unit}`;
}

/** A value as the engine reads it in a part's field or an expression: `4.7k\Omega`, `20mA`, exactly where known. */
export function engineTex(v: NumberValue): string {
  const unit = v.unit ? unitTex(v.unit).replace(/^\\mathrm\{(.*)\}$/, '$1') : '';
  // A share is held as the ratio: 0.94 is 94 %.
  if (v.unit === '%') return `${engineTex({ ...v, unit: '' })} \\cdot 100\\,\\%`;
  if (v.exact && v.exact.includes('/')) {
    const [p, q] = v.exact.split('/');
    return `\\frac{${p}}{${q}}${unit}`;
  }
  return `${plainString(v.exact !== undefined ? Number(v.exact) : v.value)}${unit}`;
}
