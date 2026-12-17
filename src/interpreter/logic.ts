import type { LogicBit, LogicFunction } from '@sdk/checks';
import {
  canonicalDnf,
  canonicalKnf,
  functionOf,
  latex,
  minimalForm,
  nandForm,
  norForm,
  not,
  ones,
  or,
  and,
  parse,
  v,
  type Expr,
} from '@sdk/logic';
import { randomFunction } from '@sdk/logic';
import type { Data } from '../format/lesson';
import { looksLikeRange, parseRange, rangeValues } from '../format/ranges';
import { chosen, valueAt, type Drawn, type ValueForm } from './draw-values';
import { evaluate } from './expression';
import { number, word, type Value } from './values';

/**
 * Logic values (spec/lesson.md § Logic values): functions drawn at random, from their rows or from
 * an expression, random expressions of a shape, and what a station or a text reads of them: a
 * row, the value at a row, the count of ones, a row's neighbours in the KV map.
 */

/** A logic function as a value, with the expression it was made from where it has one. */
export interface LogicValue {
  kind: 'logic';
  function: LogicFunction;
  expr?: Expr;
}

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A function as a value. */
export const logicValue = (f: LogicFunction, expr?: Expr): LogicValue => ({ kind: 'logic', function: f, ...(expr ? { expr } : {}) });

/** The logic function a value holds. */
export function functionIn(value: Value | undefined, what: string): LogicFunction {
  if (value?.kind !== 'logic') throw new Error(`${what} is no logic function`);
  return value.function;
}

/** The inputs a field names: a list, or a value (a variant field) holding one. */
function inputsOf(field: unknown, drawn: Drawn): string[] {
  const resolved = chosen(field, drawn);
  if (Array.isArray(resolved)) return resolved.map(String);
  if (typeof resolved === 'string') {
    const value = valueAt(drawn, resolved);
    if (value?.kind === 'list') return value.items.map((item) => (item.kind === 'word' ? item.word : String(item.kind === 'number' ? item.value : '')));
  }
  throw new Error(`inputs: no list of inputs (${JSON.stringify(field)})`);
}

/** A whole number, or the bounds of a range, from a field (a number, a range, an expression, a switch). */
function boundsOf(field: unknown, drawn: Drawn): [number, number] {
  const resolved = chosen(field, drawn);
  if (typeof resolved === 'string' && looksLikeRange(resolved)) {
    const values = rangeValues(parseRange(resolved));
    return [values[0], values[values.length - 1]];
  }
  const n = intOf(resolved, drawn);
  return [n, n];
}

/** A whole number from a field: a number or an expression. */
function intOf(field: unknown, drawn: Drawn): number {
  const value = evaluate(chosen(field, drawn) as string | number, drawn.values);
  if (value.kind !== 'number') throw new Error(`${String(field)} is no number`);
  return value.value;
}

/** A logic function of a value's name, from a field naming it. */
const functionAt = (field: unknown, drawn: Drawn): LogicFunction => functionIn(valueAt(drawn, String(field)), String(field));

/** The rows a list field gives (`[1, 3, 5]`, or a value holding a list). */
function rowsOf(field: unknown, drawn: Drawn): number[] {
  const resolved = chosen(field, drawn);
  if (resolved === undefined) return [];
  if (Array.isArray(resolved)) return resolved.map((r) => intOf(r, drawn));
  const value = evaluate(resolved as string, drawn.values);
  if (value.kind === 'list') return value.items.map((item) => (item.kind === 'number' ? item.value : NaN));
  if (value.kind === 'number') return [value.value];
  throw new Error(`${String(field)}: no rows`);
}

/** An OR of products of the sizes given, inputs sampled, each negated with a chance; never constant. */
function randomProducts(drawn: Drawn, inputs: string[], sizes: number[], negate: number): Expr {
  for (let attempt = 0; attempt < 500; attempt++) {
    const products = sizes.map((size) => and(...drawn.random.shuffle(inputs).slice(0, size).map((x) => (drawn.random.chance(negate) ? not(v(x)) : v(x)))));
    const e = products.length === 1 ? products[0] : or(...products);
    const f = functionOf(e, inputs);
    if (ones(f).length && ones(f).length < f.values.length) return e;
  }
  throw new Error('random-expression: every draw was constant');
}

/** The value forms of logic, by their key. */
export const LOGIC_FORMS: Record<string, ValueForm> = {
  'logic-function': (spec, drawn, name) => {
    const o = (isMap(spec['logic-function']) ? spec['logic-function'] : {}) as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const f = randomFunction(drawn.random, {
      inputs,
      name,
      ...(o.ones !== undefined ? { ones: boundsOf(o.ones, drawn) } : {}),
      ...(o['dont-cares'] !== undefined ? { dontCares: drawn.random.int(...boundsOf(o['dont-cares'], drawn)) } : {}),
      ...(o['min-primes'] !== undefined ? { minPrimes: intOf(o['min-primes'], drawn) } : {}),
      ...(o.cyclic === true ? { cyclic: true } : {}),
    });
    return logicValue(f);
  },
  'logic-rows': (spec, drawn, name) => {
    const o = spec['logic-rows'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const values: LogicBit[] = Array(1 << inputs.length).fill('0');
    for (const row of rowsOf(o.ones, drawn)) values[row] = '1';
    for (const row of rowsOf(o['dont-cares'], drawn)) values[row] = '-';
    return logicValue({ inputs, name, values });
  },
  'logic-expression': (spec, drawn, name) => {
    const o = spec['logic-expression'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const text = chosen(o.expression, drawn);
    const expr = parse(String(text));
    return logicValue(functionOf(expr, inputs, name), expr);
  },
  'random-expression': (spec, drawn, name) => {
    const o = spec['random-expression'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const sizes = (chosen(o.products, drawn) as unknown[]).map((size) => intOf(size, drawn));
    const expr = randomProducts(drawn, inputs, sizes, typeof o.negate === 'number' ? o.negate : 0.3);
    return logicValue(functionOf(expr, inputs, name), expr);
  },
  'row-of': (spec, drawn) => {
    const f = functionAt(spec['row-of'], drawn);
    const rows = f.values.flatMap((bit, row) => (spec.value === undefined || bit === String(spec.value) ? [row] : []));
    if (!rows.length) throw new Error(`row-of ${String(spec['row-of'])}: no row with the value ${String(spec.value)}`);
    return number(drawn.random.pick(rows));
  },
  'value-at': (spec, drawn) => {
    const f = functionAt(spec['value-at'], drawn);
    const bit = f.values[intOf(spec.row, drawn)];
    return bit === '-' ? word('-') : number(Number(bit));
  },
  'ones-count': (spec, drawn) => number(ones(functionAt(spec['ones-count'], drawn)).length),
  neighbours: (spec, drawn) => {
    const f = functionAt(spec.neighbours, drawn);
    const row = intOf(spec.row, drawn);
    const n = f.inputs.length;
    return { kind: 'list', items: f.inputs.map((_, k) => row ^ (1 << (n - 1 - k))).sort((p, q) => p - q).map((r) => number(r)) };
  },
};

// ---------------------------------------------------------------------------------------------
// Forms of a function

/** The expression forms a station asks for, as the registry names them. */
const FORMS: Record<string, string> = {
  any: 'any',
  dnf: 'dnf',
  knf: 'knf',
  'canonical-dnf': 'canonicalDnf',
  'canonical-knf': 'canonicalKnf',
  'minimal-dnf': 'minimalDnf',
  'minimal-knf': 'minimalKnf',
  'nand-only': 'nandOnly',
  'nor-only': 'norOnly',
};

/** A form as written (`minimal-dnf`) as the registry's (`minimalDnf`). */
export const formOf = (form: unknown): string => FORMS[String(form ?? 'any')] ?? String(form);

/** A right expression of `f` in a form: what a station shows as its example. */
export function exampleOf(value: LogicValue, form: string): Expr {
  const f = value.function;
  switch (form) {
    case 'canonicalDnf':
      return canonicalDnf(f);
    case 'canonicalKnf':
      return canonicalKnf(f);
    case 'knf':
    case 'minimalKnf':
      return minimalForm(f, 'knf');
    case 'nandOnly':
      return nandForm(minimalForm(f, 'dnf'));
    case 'norOnly':
      return norForm(minimalForm(f, 'knf'));
    case 'any':
      return value.expr ?? minimalForm(f, 'dnf');
    default:
      return minimalForm(f, 'dnf');
  }
}

/** An expression as LaTeX in the course's notation (∧ ∨ ¬). */
export const tex = (e: Expr) => latex(e, 'logic');
