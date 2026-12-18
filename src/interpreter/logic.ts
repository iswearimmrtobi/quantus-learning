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
import { covers, essentials, maxterm, minimalCover, minterm, multipliedOut, negationsIn, primes, randomFunction, rowsOf as patternRows, termOf, variables, type Pattern } from '@sdk/logic';
import type { Data } from '../format/lesson';
import { looksLikeRange, parseRange, rangeValues } from '../format/ranges';
import { chosen, Redraw, rowValue, valueAt, type Drawn, type ValueForm } from './draw-values';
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
  /** What else it has: a minimal form's `.cover`, a canonical form's `.short`, a term's `.pattern`. */
  fields?: Record<string, Value>;
}

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A function as a value. */
export const logicValue = (f: LogicFunction, expr?: Expr, fields?: Record<string, Value>): LogicValue => ({ kind: 'logic', function: f, ...(expr ? { expr } : {}), ...(fields ? { fields } : {}) });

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

// ---------------------------------------------------------------------------------------------
// What a function must have

/** The consensus of two products as patterns: one input opposite, the rest merged; else none. */
export function consensus(p: Pattern, q: Pattern): Pattern | undefined {
  const opposite = [...p].flatMap((c, k) => (c !== '-' && q[k] !== '-' && c !== q[k] ? [k] : []));
  if (opposite.length !== 1) return undefined;
  return [...p].map((c, k) => (k === opposite[0] ? '-' : c === '-' ? q[k] : c)).join('');
}

/** The gate-input cost of an expression: each gate's inputs, a NOT one; inputs and constants none. */
export function gateCost(e: Expr): number {
  switch (e.op) {
    case 'var':
    case 'const':
      return 0;
    case 'not':
      return 1 + gateCost(e.of);
    default:
      return e.of.length + e.of.reduce((n, x) => n + gateCost(x), 0);
  }
}

/** The function of the other inputs with input `input` set to `value`. */
export function cofactor(f: LogicFunction, input: string, value: 0 | 1): LogicFunction {
  const k = f.inputs.indexOf(input);
  if (k < 0) throw new Error(`cofactor: no input ${input}`);
  const n = f.inputs.length;
  const bit = 1 << (n - 1 - k);
  const values = f.values.filter((_, row) => ((row & bit) !== 0) === (value === 1));
  return { inputs: f.inputs.filter((x) => x !== input), ...(f.name ? { name: f.name } : {}), values };
}

const constantFunction = (f: LogicFunction) => !f.values.includes('1') || !f.values.includes('0');

/** What `require` names a function must have (spec/lesson.md § Logic values), each a test of it. */
const REQUIREMENTS: Record<string, (f: LogicFunction, argument: unknown) => boolean> = {
  'cover-larger-than-cell': (f) => minimalCover(f).some((p) => p.includes('-')),
  'knf-blocks': (f, n) => minimalCover(f, 'knf').length === Number(n),
  'has-essentials': (f) => essentials(f).length > 0,
  'essentials-not-cover': (f) => {
    const all = essentials(f);
    return all.length > 0 && !ones(f).every((row) => all.some((p) => covers(p, row)));
  },
  'prime-with-dash': (f) => primes(f).some((p) => p.includes('-')),
  'more-primes-than-cover': (f) => primes(f).length > minimalCover(f).length,
  'has-consensus': (f) => {
    const all = primes(f);
    const cover = minimalCover(f);
    return all.some((p, i) => all.some((q, j) => {
      if (j <= i) return false;
      const c = consensus(p, q);
      return !!c && all.some((r) => r !== p && r !== q && !cover.includes(r) && patternRows(c).every((row) => covers(r, row)));
    }));
  },
  'minimal-cheaper': (f) => gateCost(minimalForm(f, 'dnf')) < gateCost(canonicalDnf(f)),
  'cofactors-differ': (f, input) => {
    const [low, high] = [cofactor(f, String(input), 0), cofactor(f, String(input), 1)];
    return !constantFunction(low) && !constantFunction(high) && low.values.join('') !== high.values.join('');
  },
};

/** The requirements as written: names, or a name with its argument (`knf-blocks: 2`). */
function requirementsOf(field: unknown): [string, unknown][] {
  const list = Array.isArray(field) ? field : field === undefined ? [] : [field];
  return list.flatMap((entry) => (isMap(entry) ? Object.entries(entry) : [[String(entry), undefined] as [string, unknown]]));
}

/** Whether `f` has all it must. */
function meets(f: LogicFunction, requirements: [string, unknown][]): boolean {
  return requirements.every(([name, argument]) => {
    const test = REQUIREMENTS[name];
    if (!test) throw new Error(`require: no requirement ${name}`);
    return test(f, argument);
  });
}

/** A function given by its rows or an expression, which has what it must or is drawn again (its rows may be drawn values). */
function fixed(value: LogicValue, o: Data, drawn: Drawn, name: string): LogicValue {
  const requirements = requirementsOf(chosen(o.require, drawn));
  if (!meets(value.function, requirements)) throw new Redraw(`${name} has not ${requirements.map(([r]) => r).join(', ')}`);
  return value;
}

/** Draws for a function that meets its requirements: this many, then all values again. */
const FUNCTION_TRIES = 200;

/** The value forms of logic, by their key. */
export const LOGIC_FORMS: Record<string, ValueForm> = {
  'logic-function': (spec, drawn, name) => {
    const o = (isMap(spec['logic-function']) ? spec['logic-function'] : {}) as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const requirements = requirementsOf(chosen(o.require, drawn));
    for (let attempt = 0; attempt < FUNCTION_TRIES; attempt++) {
      const f = randomFunction(drawn.random, {
        inputs,
        name,
        ...(o.ones !== undefined ? { ones: boundsOf(o.ones, drawn) } : {}),
        ...(o['dont-cares'] !== undefined ? { dontCares: drawn.random.int(...boundsOf(o['dont-cares'], drawn)) } : {}),
        ...(o['min-primes'] !== undefined ? { minPrimes: intOf(o['min-primes'], drawn) } : {}),
        ...(o.cyclic === true ? { cyclic: true } : {}),
      });
      if (meets(f, requirements)) return logicValue(f);
    }
    throw new Redraw(`${name}: no function of ${FUNCTION_TRIES} has ${requirements.map(([r]) => r).join(', ')}`);
  },
  'logic-rows': (spec, drawn, name) => {
    const o = spec['logic-rows'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const values: LogicBit[] = Array(1 << inputs.length).fill('0');
    for (const row of rowsOf(o.ones, drawn)) values[row] = '1';
    for (const row of rowsOf(o['dont-cares'], drawn)) values[row] = '-';
    return fixed(logicValue({ inputs, name, values }), o, drawn, name);
  },
  'logic-expression': (spec, drawn, name) => {
    const o = spec['logic-expression'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const text = chosen(o.expression, drawn);
    const expr = parse(String(text));
    return fixed(logicValue(functionOf(expr, inputs, name), expr), o, drawn, name);
  },
  'random-expression': (spec, drawn, name) => {
    const o = spec['random-expression'] as Data;
    const inputs = inputsOf(o.inputs, drawn);
    const sizes = (chosen(o.products, drawn) as unknown[]).map((size) => intOf(size, drawn));
    const requirements = requirementsOf(chosen(o.require, drawn));
    for (let attempt = 0; attempt < FUNCTION_TRIES; attempt++) {
      const expr = randomProducts(drawn, inputs, sizes, typeof o.negate === 'number' ? o.negate : 0.3);
      const f = functionOf(expr, inputs, name);
      if (meets(f, requirements)) return logicValue(f, expr);
    }
    throw new Redraw(`${name}: no expression of ${FUNCTION_TRIES} has ${requirements.map(([r]) => r).join(', ')}`);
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
// Derived values

/** The expression a value stands for: its own, else its function's minimal DNF. */
function exprAt(field: unknown, drawn: Drawn): { expr: Expr; f: LogicFunction } {
  const value = valueAt(drawn, String(field));
  if (value?.kind !== 'logic') throw new Error(`${String(field)} is no logic value`);
  return { expr: value.expr ?? minimalForm(value.function, 'dnf'), f: value.function };
}

/** A form as written: `dnf` or `knf`. */
const dnfOrKnf = (x: unknown): 'dnf' | 'knf' => (x === 'knf' ? 'knf' : 'dnf');

/** An expression as a value over `inputs`. */
const exprValue = (expr: Expr, inputs: string[], fields?: Record<string, Value>) => logicValue(functionOf(expr, inputs), expr, fields);

/** Terms as a list: each its expression, `.pattern` its pattern. */
const termsValue = (patterns: Pattern[], inputs: string[], form: 'dnf' | 'knf'): Value => ({
  kind: 'list',
  items: patterns.map((p) => exprValue(termOf(p, inputs, form), inputs, { pattern: word(p) })),
});

/** The pattern of a product (or a sum, for a KNF) of literals over `inputs`. */
export function patternOf(e: Expr, inputs: string[], form: 'dnf' | 'knf' = 'dnf'): Pattern {
  const literals = e.op === (form === 'dnf' ? 'and' : 'or') ? (e as { of: Expr[] }).of : [e];
  const pattern = inputs.map(() => '-');
  for (const l of literals) {
    const [name, positive] = l.op === 'var' ? [l.name, true] : l.op === 'not' && l.of.op === 'var' ? [l.of.name, false] : [undefined, false];
    if (name === undefined) throw new Error(`${tex(e)} is no ${form === 'dnf' ? 'product' : 'sum'} of inputs`);
    pattern[inputs.indexOf(name)] = positive === (form === 'dnf') ? '1' : '0';
  }
  return pattern.join('');
}

/** The gate inputs of an expression written out, gate by gate: `2 + 2 + 3`. */
function costSum(e: Expr): string[] {
  switch (e.op) {
    case 'var':
    case 'const':
      return [];
    case 'not':
      return ['1', ...costSum(e.of)];
    default:
      return [...e.of.flatMap(costSum), String(e.of.length)];
  }
}

/** The expressions one change away from `e`: an AND for an OR (or back), a literal negated. */
export function mutationsOf(e: Expr): Expr[] {
  switch (e.op) {
    case 'var':
      return [not(e)];
    case 'const':
      return [{ op: 'const', value: !e.value }];
    case 'not':
      return e.of.op === 'var' ? [e.of] : mutationsOf(e.of).map((x) => not(x));
    default: {
      const swapped: Expr[] = e.op === 'and' ? [or(...e.of)] : e.op === 'or' ? [and(...e.of)] : [];
      const inner = e.of.flatMap((x, k) => mutationsOf(x).map((m) => ({ ...e, of: e.of.map((y, j) => (j === k ? m : y)) }) as Expr));
      return [...swapped, ...inner];
    }
  }
}

export const DERIVED_FORMS: Record<string, ValueForm> = {
  minimal: (spec, drawn) => {
    const f = functionAt(spec.minimal, drawn);
    const form = dnfOrKnf(chosen(spec.form, drawn));
    const cover = minimalCover(f, form);
    return logicValue(f, minimalForm(f, form), { cover: termsValue(cover, f.inputs, form) });
  },
  canonical: (spec, drawn) => {
    const f = functionAt(spec.canonical, drawn);
    const form = dnfOrKnf(chosen(spec.form, drawn));
    const rows = form === 'dnf' ? ones(f) : f.values.flatMap((bit, row) => (bit === '0' ? [row] : []));
    const short = `${form === 'dnf' ? '\\Sigma m' : '\\Pi M'}(${rows.join(', ')})`;
    return logicValue(f, form === 'dnf' ? canonicalDnf(f) : canonicalKnf(f), { short: word(`$${short}$`) });
  },
  primes: (spec, drawn) => {
    const f = functionAt(spec.primes, drawn);
    const form = dnfOrKnf(chosen(spec.form, drawn));
    return termsValue(primes(f, form), f.inputs, form);
  },
  essentials: (spec, drawn) => {
    const f = functionAt(spec.essentials, drawn);
    const form = dnfOrKnf(chosen(spec.form, drawn));
    return termsValue(essentials(f, form), f.inputs, form);
  },
  minterm: (spec, drawn) => {
    const f = functionAt(spec.minterm, drawn);
    return exprValue(minterm(f.inputs, intOf(spec.row, drawn)), f.inputs);
  },
  maxterm: (spec, drawn) => {
    const f = functionAt(spec.maxterm, drawn);
    return exprValue(maxterm(f.inputs, intOf(spec.row, drawn)), f.inputs);
  },
  'multiplied-out': (spec, drawn) => {
    const { expr, f } = exprAt(spec['multiplied-out'], drawn);
    return exprValue(multipliedOut(expr, dnfOrKnf(chosen(spec.form, drawn))), f.inputs);
  },
  'negations-in': (spec, drawn) => {
    const { expr, f } = exprAt(spec['negations-in'], drawn);
    return exprValue(negationsIn(expr), f.inputs);
  },
  'nand-only': (spec, drawn) => {
    const f = functionAt(spec['nand-only'], drawn);
    return logicValue(f, nandForm(minimalForm(f, 'dnf')));
  },
  'nor-only': (spec, drawn) => {
    const f = functionAt(spec['nor-only'], drawn);
    return logicValue(f, norForm(minimalForm(f, 'knf')));
  },
  cofactor: (spec, drawn) => {
    const f = functionAt(spec.cofactor, drawn);
    const g = cofactor(f, String(chosen(spec.input, drawn)), intOf(spec.value ?? 1, drawn) ? 1 : 0);
    return logicValue(g, minimalForm(g, 'dnf'));
  },
  consensus: (spec, drawn) => {
    const [p, q] = (chosen(spec.consensus, drawn) as unknown[]).map((x) => exprAt(x, drawn));
    const inputs = p.f.inputs;
    const [a, b] = [patternOf(p.expr, inputs), patternOf(q.expr, inputs)];
    const c = consensus(a, b);
    if (!c) throw new Redraw(`consensus: ${tex(p.expr)} and ${tex(q.expr)} have none`);
    // The near miss: the opposite input kept as in the first.
    const at = [...a].findIndex((x, k) => x !== '-' && b[k] !== '-' && x !== b[k]);
    const decoy = [...c].map((x, k) => (k === at ? a[k] : x)).join('');
    return exprValue(termOf(c, inputs), inputs, { decoy: exprValue(termOf(decoy, inputs), inputs) });
  },
  cost: (spec, drawn) => {
    const { expr } = exprAt(spec.cost, drawn);
    const n = gateCost(expr);
    return number(n, { exact: String(n), fields: { sum: word(costSum(expr).join(' + ')) } });
  },
  mutants: (spec, drawn, name) => {
    const { expr, f } = exprAt(spec.mutants, drawn);
    const seen = new Set([f.values.join('')]);
    const found: Expr[] = [];
    for (const m of drawn.random.shuffle(mutationsOf(expr))) {
      const key = functionOf(m, f.inputs).values.join('');
      if (seen.has(key) || !variables(m).length) continue;
      seen.add(key);
      found.push(m);
    }
    const count = spec.count === undefined ? 2 : intOf(spec.count, drawn);
    if (found.length < count) throw new Redraw(`${name}: ${found.length} of ${count} mutants`);
    return { kind: 'list', items: found.slice(0, count).map((m) => exprValue(m, f.inputs)) };
  },
  table: (spec, drawn) => {
    const { expr } = exprAt(spec.of, drawn);
    return rowValue(drawn, String(chosen(spec.table, drawn)).replace(/^table\./, ''), expr.op === 'not' ? 'not' : expr.op);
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
