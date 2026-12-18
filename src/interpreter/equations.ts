import { isMoney, numberTex, valueTex } from './format';
import { formulaLatex, parseFormula } from './formula';
import type { NumberValue, Value } from './values';

/**
 * An equation template (M1) written as LaTeX: its sides with the values as their symbols or as
 * numbers, the unknown as itself or as a number put in. Shared by the texts and the maths blocks.
 */

/** An equation as written: its sides over values and the unknown. */
export interface Equation {
  left: string;
  right: string;
  unknown: string;
}

/** The equation a value holds. */
export function equationIn(value: Value | undefined, what: string): Equation & { x: NumberValue } {
  if (value?.kind !== 'record' || !value.equation) throw new Error(`${what} is no equation`);
  return { ...value.equation, x: value.fields.x as NumberValue };
}

/** A number as an equation writes it, without its unit: money with its cents. */
export function bareTex(value: NumberValue, language: string): string {
  if (isMoney(value.unit)) return valueTex(value, language).split('\\,')[0];
  return numberTex(value.value, language, value.digits ?? 6);
}

/** A side of an equation as LaTeX: its values by their symbols, or in numbers; the unknown as itself, or as `x` gives it. */
export function sideTex(side: string, eq: Equation, lookup: (name: string) => Value | undefined, language: string, mode: 'symbols' | 'numbers', x?: string): string {
  return formulaLatex(parseFormula(side), (name) => {
    if (name === eq.unknown) return x ?? eq.unknown;
    const value = lookup(name);
    if (value?.kind !== 'number') return name;
    return mode === 'symbols' ? (value.symbol ?? name) : bareTex(value, language);
  });
}

/** The equation as LaTeX, in symbols or in numbers. */
export const equationTex = (eq: Equation, lookup: (name: string) => Value | undefined, language: string, mode: 'symbols' | 'numbers') =>
  `${sideTex(eq.left, eq, lookup, language, mode)} = ${sideTex(eq.right, eq, lookup, language, mode)}`;

