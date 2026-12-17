/**
 * Logic for the lessons of the digital pack, without the engine (a lesson's `make` runs before it
 * is there): expressions as trees, written as LaTeX in both notations; their truth tables; the
 * canonical forms; prime implicants and a minimal cover (Quine–McCluskey and a search over the
 * covers, for the few inputs of a first course); NAND-only and NOR-only forms; random functions.
 * The engine checks every answer; this only writes the tasks and their examples. Variables are
 * listed most significant first (c, b, a), so row i of a table is the number i.
 */
import type { LogicBit, LogicFunction } from '@sdk/checks';
import type { Random } from '@sdk/random';

// ---------------------------------------------------------------------------------------------
// Expressions.

export type Op = 'and' | 'or' | 'xor' | 'xnor' | 'nand' | 'nor' | 'implies';

export type Expr = { op: 'var'; name: string } | { op: 'const'; value: boolean } | { op: 'not'; of: Expr } | { op: Op; of: Expr[] };

export const v = (name: string): Expr => ({ op: 'var', name });
export const constant = (value: boolean): Expr => ({ op: 'const', value });
export const not = (of: Expr): Expr => ({ op: 'not', of });

/** An AND or OR of `of`, one inside another of the same kind taken in; a single operand alone. */
function joined(op: 'and' | 'or', of: Expr[]): Expr {
  const flat = of.flatMap((e) => (e.op === op ? (e as { of: Expr[] }).of : [e]));
  return flat.length === 1 ? flat[0] : { op, of: flat };
}

export const and = (...of: Expr[]): Expr => joined('and', of);
export const or = (...of: Expr[]): Expr => joined('or', of);
export const xor = (...of: Expr[]): Expr => ({ op: 'xor', of });
export const xnor = (a: Expr, b: Expr): Expr => ({ op: 'xnor', of: [a, b] });
export const nand = (a: Expr, b: Expr): Expr => ({ op: 'nand', of: [a, b] });
export const nor = (a: Expr, b: Expr): Expr => ({ op: 'nor', of: [a, b] });
export const implies = (a: Expr, b: Expr): Expr => ({ op: 'implies', of: [a, b] });

/** The value of `e` with each variable's value from `values`. */
export function evaluate(e: Expr, values: Record<string, boolean>): boolean {
  switch (e.op) {
    case 'var':
      if (!(e.name in values)) throw new Error(`No value for ${e.name}`);
      return values[e.name];
    case 'const':
      return e.value;
    case 'not':
      return !evaluate(e.of, values);
  }
  const vs = e.of.map((o) => evaluate(o, values));
  switch (e.op) {
    case 'and':
      return vs.every(Boolean);
    case 'or':
      return vs.some(Boolean);
    case 'xor':
      return vs.filter(Boolean).length % 2 === 1;
    case 'xnor':
      return vs.filter(Boolean).length % 2 === 0;
    case 'nand':
      return !vs.every(Boolean);
    case 'nor':
      return !vs.some(Boolean);
    case 'implies':
      return !vs[0] || vs[1];
  }
}

/** The values of the inputs in row `row`, the first input the most significant bit. */
export function rowValues(inputs: string[], row: number): Record<string, boolean> {
  const n = inputs.length;
  return Object.fromEntries(inputs.map((name, k) => [name, ((row >> (n - 1 - k)) & 1) === 1]));
}

/** The truth table of `e` over `inputs`, row by row. */
export const tableOf = (e: Expr, inputs: string[]): LogicBit[] =>
  Array.from({ length: 1 << inputs.length }, (_, row) => (evaluate(e, rowValues(inputs, row)) ? '1' : '0'));

/** The function of `e` over `inputs`, named `name`. */
export const functionOf = (e: Expr, inputs: string[], name?: string): LogicFunction => ({ inputs, ...(name ? { name } : {}), values: tableOf(e, inputs) });

/** The variables of `e`, as they first appear. */
export function variables(e: Expr): string[] {
  if (e.op === 'var') return [e.name];
  if (e.op === 'const') return [];
  if (e.op === 'not') return variables(e.of);
  return [...new Set(e.of.flatMap(variables))];
}

/** How many operators `e` has: a measure of how long it is. */
export function size(e: Expr): number {
  if (e.op === 'var' || e.op === 'const') return 0;
  if (e.op === 'not') return 1 + size(e.of);
  return e.of.length - 1 + e.of.reduce((n, o) => n + size(o), 0);
}

// ---------------------------------------------------------------------------------------------
// Writing.

/** `logic`: ∧ ∨ ¬ as in the course; `technical`: · + and the bar. */
export type Notation = 'logic' | 'technical';

/** How tightly an operator binds, as the Quantus parser reads it: higher binds tighter. */
function rank(e: Expr, notation: Notation): number {
  switch (e.op) {
    case 'var':
    case 'const':
    case 'not':
      return 9;
    case 'implies':
      return 0;
    case 'nor':
      return notation === 'technical' ? 9 : 1;
    case 'or':
      return 2;
    case 'xor':
    case 'xnor':
      return 3;
    case 'nand':
      return notation === 'technical' ? 9 : 4;
    case 'and':
      return 5;
  }
}

/** The name of a variable as LaTeX: `x_1` with its index in braces. */
const name = (n: string) => n.replace(/_(\w+)$/, '_{$1}');

const SIGNS: Record<Notation, Record<Op, string>> = {
  logic: { and: '\\land', or: '\\lor', xor: '\\oplus', xnor: '\\leftrightarrow', nand: '\\uparrow', nor: '\\downarrow', implies: '\\rightarrow' },
  technical: { and: '\\cdot', or: '+', xor: '\\oplus', xnor: '\\odot', nand: '\\uparrow', nor: '\\downarrow', implies: '\\rightarrow' },
};

/**
 * `e` as LaTeX in `notation`, with the brackets the Quantus parser needs and no more: AND binds
 * tighter than OR; any other two operators meeting are bracketed, so the reader never has to
 * know more precedence rules than that.
 */
export function latex(e: Expr, notation: Notation = 'logic'): string {
  switch (e.op) {
    case 'var':
      return name(e.name);
    case 'const':
      return e.value ? '1' : '0';
    case 'not':
      return e.of.op === 'var' || e.of.op === 'const' ? (notation === 'logic' ? `\\lnot ${latex(e.of, notation)}` : `\\overline{${latex(e.of, notation)}}`) : `\\overline{${latex(e.of, notation)}}`;
  }
  if (notation === 'technical' && (e.op === 'nand' || e.op === 'nor')) return `\\overline{${latex({ op: e.op === 'nand' ? 'and' : 'or', of: e.of }, notation)}}`;
  const parts = e.of.map((o) => {
    const text = latex(o, notation);
    // A variable, a negation or a bar needs none, nor does AND inside OR; any other operator
    // inside another is bracketed.
    const plain = rank(o, notation) === 9 || (e.op === 'or' && o.op === 'and');
    return plain ? text : `(${text})`;
  });
  return parts.join(` ${SIGNS[notation][e.op]} `);
}

// ---------------------------------------------------------------------------------------------
// Reading.

type Token = { kind: 'var'; name: string } | { kind: 'const'; value: boolean } | { kind: 'op'; op: Op } | { kind: 'not' } | { kind: 'open' } | { kind: 'close' } | { kind: 'bar' };

const WORDS: Record<string, Token> = {
  land: { kind: 'op', op: 'and' },
  wedge: { kind: 'op', op: 'and' },
  cdot: { kind: 'op', op: 'and' },
  lor: { kind: 'op', op: 'or' },
  vee: { kind: 'op', op: 'or' },
  oplus: { kind: 'op', op: 'xor' },
  leftrightarrow: { kind: 'op', op: 'xnor' },
  odot: { kind: 'op', op: 'xnor' },
  uparrow: { kind: 'op', op: 'nand' },
  downarrow: { kind: 'op', op: 'nor' },
  rightarrow: { kind: 'op', op: 'implies' },
  to: { kind: 'op', op: 'implies' },
  lnot: { kind: 'not' },
  neg: { kind: 'not' },
  overline: { kind: 'bar' },
  left: { kind: 'open' },
  right: { kind: 'close' },
};

function tokens(text: string): Token[] {
  const out: Token[] = [];
  let k = 0;
  while (k < text.length) {
    const ch = text[k];
    if (/\s/.test(ch)) k++;
    else if (ch === '\\') {
      const word = /^\\([a-zA-Z]+)/.exec(text.slice(k));
      if (!word) throw new Error(`Cannot read ${text.slice(k)}`);
      k += word[0].length;
      const token = WORDS[word[1]];
      if (!token) throw new Error(`Unknown \\${word[1]} in ${text}`);
      // \left( and \right) are brackets: the bracket after them is skipped.
      if (token.kind === 'open' || token.kind === 'close') k++;
      out.push(token);
    } else if (ch === '(' || ch === '{') (out.push({ kind: 'open' }), k++);
    else if (ch === ')' || ch === '}') (out.push({ kind: 'close' }), k++);
    else if (ch === '&' || ch === '*') (out.push({ kind: 'op', op: 'and' }), k++);
    else if (ch === '|' || ch === '+') (out.push({ kind: 'op', op: 'or' }), k++);
    else if (ch === '!' || ch === '~') (out.push({ kind: 'not' }), k++);
    else if (ch === '0' || ch === '1') (out.push({ kind: 'const', value: ch === '1' }), k++);
    else {
      const word = /^[a-zA-Z](?:_(?:\{\w+\}|\w+))?/.exec(text.slice(k));
      if (!word) throw new Error(`Cannot read ${text.slice(k)}`);
      out.push({ kind: 'var', name: word[0].replace(/[{}]/g, '') });
      k += word[0].length;
    }
  }
  return out;
}

/** Binding of the binary operators, loosest first, as the Quantus parser reads them. */
const LEVELS: Op[][] = [['implies'], ['nor'], ['or'], ['xor', 'xnor'], ['nand'], ['and']];

/**
 * An expression read from LaTeX (or plain `& | !`), with the precedence of the Quantus parser:
 * the implication loosest (and to the right), then NOR, OR, XOR and XNOR, NAND, AND, NOT. For
 * the examples and scenarios of the lessons; the engine reads the learner's answers.
 */
export function parse(text: string): Expr {
  const list = tokens(text);
  let at = 0;
  const peek = () => list[at];
  const level = (k: number): Expr => {
    if (k === LEVELS.length) return unary();
    const left = level(k + 1);
    const next = peek();
    if (!next || next.kind !== 'op' || !LEVELS[k].includes(next.op)) return left;
    at++;
    if (next.op === 'implies') return implies(left, level(k));
    let e: Expr = { op: next.op, of: [left, level(k + 1)] };
    for (let more = peek(); more && more.kind === 'op' && LEVELS[k].includes(more.op); more = peek()) {
      at++;
      e = { op: more.op, of: [e, level(k + 1)] };
    }
    return e.op === 'and' || e.op === 'or' ? joined(e.op, e.of) : e;
  };
  const unary = (): Expr => {
    const token = list[at++];
    if (!token) throw new Error(`Unfinished: ${text}`);
    switch (token.kind) {
      case 'not':
        return not(unary());
      case 'bar': {
        expect('open');
        const inner = level(0);
        expect('close');
        return not(inner);
      }
      case 'open': {
        const inner = level(0);
        expect('close');
        return inner;
      }
      case 'var':
        return v(token.name);
      case 'const':
        return constant(token.value);
      default:
        throw new Error(`Unexpected operator in ${text}`);
    }
  };
  const expect = (kind: 'open' | 'close') => {
    if (list[at]?.kind !== kind) throw new Error(`Missing bracket in ${text}`);
    at++;
  };
  const e = level(0);
  if (at !== list.length) throw new Error(`Left over in ${text}`);
  return e;
}

/** `e` written both ways, for a text that shows one notation and accepts both. */
export const written = (e: Expr) => ({ logic: latex(e, 'logic'), technical: latex(e, 'technical') });

// ---------------------------------------------------------------------------------------------
// Tables and canonical forms.

/** The rows where `f` is 1, 0 and don't care. */
export const ones = (f: LogicFunction) => f.values.flatMap((v, row) => (v === '1' ? [row] : []));
export const zeros = (f: LogicFunction) => f.values.flatMap((v, row) => (v === '0' ? [row] : []));
export const dontCares = (f: LogicFunction) => f.values.flatMap((v, row) => (v === '-' ? [row] : []));

/** The bits of row `row` of a table of `n` inputs, most significant first. */
export const bits = (row: number, n: number) => row.toString(2).padStart(n, '0');

/** The minterm of `row`: the AND of every input, negated where its bit is 0. */
export const minterm = (inputs: string[], row: number): Expr => and(...inputs.map((x, k) => (bits(row, inputs.length)[k] === '1' ? v(x) : not(v(x)))));

/** The maxterm of `row`: the OR of every input, negated where its bit is 1. */
export const maxterm = (inputs: string[], row: number): Expr => or(...inputs.map((x, k) => (bits(row, inputs.length)[k] === '0' ? v(x) : not(v(x)))));

/** The canonical DNF: the OR of the minterms of the 1s (0 if there are none). */
export const canonicalDnf = (f: LogicFunction): Expr => (ones(f).length ? or(...ones(f).map((row) => minterm(f.inputs, row))) : constant(false));

/** The canonical KNF: the AND of the maxterms of the 0s (1 if there are none). */
export const canonicalKnf = (f: LogicFunction): Expr => (zeros(f).length ? and(...zeros(f).map((row) => maxterm(f.inputs, row))) : constant(true));

/** The list of minterms, `\sum m(1, 3) + d(5)`, as the engine reads it. */
export function mintermList(f: LogicFunction): string {
  const d = dontCares(f);
  return `\\sum m(${ones(f).join(', ')})${d.length ? ` + d(${d.join(', ')})` : ''}`;
}

/** The list of maxterms, `\prod M(0, 2) \cdot d(5)`. */
export function maxtermList(f: LogicFunction): string {
  const d = dontCares(f);
  return `\\prod M(${zeros(f).join(', ')})${d.length ? ` \\cdot d(${d.join(', ')})` : ''}`;
}

// ---------------------------------------------------------------------------------------------
// Minimising.

/** A term as a pattern over the inputs, most significant first: `1`, `0`, or `-` where it was combined away. */
export type Pattern = string;

/** Whether `pattern` covers row `row`. */
export const covers = (pattern: Pattern, row: number) => [...pattern].every((c, k) => c === '-' || c === bits(row, pattern.length)[k]);

/** The rows `pattern` covers. */
export const rowsOf = (pattern: Pattern) => Array.from({ length: 1 << pattern.length }, (_, row) => row).filter((row) => covers(pattern, row));

/** The two patterns combined, if they differ in one place only. */
function combine(a: Pattern, b: Pattern): Pattern | null {
  let at = -1;
  for (let k = 0; k < a.length; k++) {
    if (a[k] === b[k]) continue;
    if (a[k] === '-' || b[k] === '-' || at >= 0) return null;
    at = k;
  }
  return at < 0 ? null : a.slice(0, at) + '-' + a.slice(at + 1);
}

/** One round of a Quine–McCluskey table: its terms, and whether each was combined. */
export interface QmcRound {
  terms: { pattern: Pattern; combined: boolean }[];
}

/**
 * The Quine–McCluskey rounds over the 1s and don't cares of `f` (the 0s and don't cares for the
 * KNF): each round's distinct terms, sorted by their number of 1s, and which were combined.
 */
export function qmcRounds(f: LogicFunction, form: 'dnf' | 'knf' = 'dnf'): QmcRound[] {
  const n = f.inputs.length;
  const start = [...(form === 'dnf' ? ones(f) : zeros(f)), ...dontCares(f)].sort((a, b) => a - b).map((row) => bits(row, n));
  const rounds: QmcRound[] = [];
  let current = start;
  while (current.length) {
    const combined = new Set<Pattern>();
    const next = new Set<Pattern>();
    for (let i = 0; i < current.length; i++)
      for (let j = i + 1; j < current.length; j++) {
        const c = combine(current[i], current[j]);
        if (c) {
          combined.add(current[i]);
          combined.add(current[j]);
          next.add(c);
        }
      }
    const count = (p: Pattern) => [...p].filter((c) => c === '1').length;
    rounds.push({ terms: [...current].sort((a, b) => count(a) - count(b) || a.localeCompare(b)).map((pattern) => ({ pattern, combined: combined.has(pattern) })) });
    current = [...next];
  }
  return rounds;
}

/** The prime implicants of `f` (implicates for the KNF): the terms of every round not combined. */
export function primes(f: LogicFunction, form: 'dnf' | 'knf' = 'dnf'): Pattern[] {
  const wanted = form === 'dnf' ? ones(f) : zeros(f);
  // A prime over don't cares only covers nothing that matters.
  return qmcRounds(f, form)
    .flatMap((r) => r.terms.filter((t) => !t.combined).map((t) => t.pattern))
    .filter((p) => wanted.some((row) => covers(p, row)));
}

/** The essential primes: those alone in covering some 1 (0 for the KNF). */
export function essentials(f: LogicFunction, form: 'dnf' | 'knf' = 'dnf'): Pattern[] {
  const all = primes(f, form);
  const wanted = form === 'dnf' ? ones(f) : zeros(f);
  return all.filter((p) => wanted.some((row) => covers(p, row) && all.filter((q) => covers(q, row)).length === 1));
}

/** The literals of a pattern. */
const literals = (p: Pattern) => [...p].filter((c) => c !== '-').length;

/** The cost of a cover as the engine compares them: the terms, then the literals. */
const cost = (cover: Pattern[]) => cover.length * 1000 + cover.reduce((n, p) => n + literals(p), 0);

/**
 * A minimal cover of the 1s (the 0s for the KNF) by prime implicants: the essential ones, then
 * the cheapest set of the others that covers the rest, searched through all (few inputs only).
 */
export function minimalCover(f: LogicFunction, form: 'dnf' | 'knf' = 'dnf'): Pattern[] {
  const wanted = form === 'dnf' ? ones(f) : zeros(f);
  const all = primes(f, form);
  const chosen = essentials(f, form);
  const left = wanted.filter((row) => !chosen.some((p) => covers(p, row)));
  const others = all.filter((p) => !chosen.includes(p));
  let best: Pattern[] | null = left.length ? null : [];
  if (!best) {
    if (others.length > 16) throw new Error('Too many prime implicants for the search.');
    for (let mask = 1; mask < 1 << others.length; mask++) {
      const set = others.filter((_, k) => (mask >> k) & 1);
      if (left.every((row) => set.some((p) => covers(p, row))) && (!best || cost(set) < cost(best))) best = set;
    }
  }
  return [...chosen, ...(best ?? [])].sort();
}

/** Whether the cover table of `f` is cyclic: no essential prime, but something to cover. */
export const cyclic = (f: LogicFunction, form: 'dnf' | 'knf' = 'dnf') => (form === 'dnf' ? ones(f) : zeros(f)).length > 0 && essentials(f, form).length === 0;

/** The product (DNF) or sum (KNF) of a pattern over `inputs`. */
export function termOf(pattern: Pattern, inputs: string[], form: 'dnf' | 'knf' = 'dnf'): Expr {
  const lits = [...pattern].flatMap((c, k) => (c === '-' ? [] : [(c === '1') === (form === 'dnf') ? v(inputs[k]) : not(v(inputs[k]))]));
  if (!lits.length) return constant(form === 'dnf');
  return form === 'dnf' ? and(...lits) : or(...lits);
}

/** The DNF (KNF) of the terms: their OR (AND); 0 (1) without any. */
export function formOf(cover: Pattern[], inputs: string[], form: 'dnf' | 'knf' = 'dnf'): Expr {
  if (!cover.length) return constant(form === 'knf');
  const terms = cover.map((p) => termOf(p, inputs, form));
  return form === 'dnf' ? or(...terms) : and(...terms);
}

/** A minimal DNF (KNF) of `f`. */
export const minimalForm = (f: LogicFunction, form: 'dnf' | 'knf' = 'dnf') => formOf(minimalCover(f, form), f.inputs, form);

// ---------------------------------------------------------------------------------------------
// NAND and NOR.

/**
 * `e` (a DNF) with NAND gates only, written with bars: a product becomes the bar over it, the OR
 * of the terms the bar over the AND of the barred terms; a lone negated variable an inverter.
 */
export function nandForm(dnf: Expr): Expr {
  const terms = dnf.op === 'or' ? dnf.of : [dnf];
  const barred = terms.map((t) => (t.op === 'not' ? t.of : not(t)));
  return not(and(...barred));
}

/** `e` (a KNF) with NOR gates only, written with bars: the dual of `nandForm`. */
export function norForm(knf: Expr): Expr {
  const terms = knf.op === 'and' ? knf.of : [knf];
  const barred = terms.map((t) => (t.op === 'not' ? t.of : not(t)));
  return not(or(...barred));
}

/** `e` with De Morgan applied to its top: ¬(a ∧ b) = ¬a ∨ ¬b, ¬(a ∨ b) = ¬a ∧ ¬b. */
export function deMorgan(e: Expr): Expr {
  if (e.op !== 'not') return e;
  const inner = e.of;
  const flip = (x: Expr) => (x.op === 'not' ? x.of : not(x));
  if (inner.op === 'and') return or(...inner.of.map(flip));
  if (inner.op === 'or') return and(...inner.of.map(flip));
  return e;
}

/** `e` with every negation pushed down to the variables (De Morgan throughout), the other operators of AND, OR and NOT kept. */
export function negationsIn(e: Expr): Expr {
  if (e.op === 'var' || e.op === 'const') return e;
  if (e.op === 'not') {
    const inner = e.of;
    if (inner.op === 'var') return e;
    if (inner.op === 'const') return constant(!inner.value);
    if (inner.op === 'not') return negationsIn(inner.of);
    if (inner.op === 'and') return or(...inner.of.map((x) => negationsIn(not(x))));
    if (inner.op === 'or') return and(...inner.of.map((x) => negationsIn(not(x))));
    return e;
  }
  const of = e.of.map(negationsIn);
  return e.op === 'and' ? and(...of) : e.op === 'or' ? or(...of) : { op: e.op, of };
}

/**
 * `e` multiplied out into a DNF (or, dually, a KNF): negations drawn in to the inputs, then the
 * distributive law, then terms with an input and its negation dropped and repeated literals and
 * terms taken once. Written as a learner would write it step by step, not minimised.
 */
export function multipliedOut(e: Expr, form: 'dnf' | 'knf' = 'dnf'): Expr {
  type Literal = Expr;
  const inner = form === 'dnf' ? 'and' : 'or';
  // The terms of `x`: each a list of literals.
  const terms = (x: Expr): Literal[][] => {
    if (x.op === 'var' || x.op === 'const' || (x.op === 'not' && x.of.op === 'var')) return [[x]];
    if (x.op === inner) return x.of.map(terms).reduce((acc, next) => acc.flatMap((a) => next.map((b) => [...a, ...b])), [[]] as Literal[][]);
    if (x.op === (form === 'dnf' ? 'or' : 'and')) return x.of.flatMap(terms);
    throw new Error(`Cannot multiply out ${x.op}.`);
  };
  const key = (l: Literal) => latex(l);
  const seen = new Set<string>();
  const kept: Expr[] = [];
  for (const term of terms(negationsIn(e))) {
    const literals = term.filter((l, k) => term.findIndex((m) => key(m) === key(l)) === k);
    const names = new Set(literals.map((l) => (l.op === 'not' ? `!${key(l.of)}` : key(l))));
    if ([...names].some((n) => !n.startsWith('!') && names.has(`!${n}`))) continue;
    const written = (form === 'dnf' ? and : or)(...literals);
    if (seen.has(key(written))) continue;
    seen.add(key(written));
    kept.push(written);
  }
  if (!kept.length) return constant(form === 'knf');
  return (form === 'dnf' ? or : and)(...kept);
}

// ---------------------------------------------------------------------------------------------
// Random functions and expressions.

export interface FunctionOptions {
  /** The inputs, most significant first. */
  inputs: string[];
  /** How many 1s, from–to; a fair coin per row if not given. */
  ones?: [number, number];
  /** How many don't cares. */
  dontCares?: number;
  /** Not the constant 0 or 1 (default). */
  notConstant?: boolean;
  /** Depends on every input (default). */
  allInputs?: boolean;
  /** Its cover table is cyclic: no essential prime implicant. */
  cyclic?: boolean;
  /** At least this many prime implicants. */
  minPrimes?: number;
  /** The output's name. */
  name?: string;
}

/** Whether `f` depends on input `k`: some row differs from its neighbour across that bit. */
export function dependsOn(f: LogicFunction, k: number): boolean {
  const n = f.inputs.length;
  const bit = 1 << (n - 1 - k);
  return f.values.some((value, row) => {
    const other = f.values[row ^ bit];
    return value !== '-' && other !== '-' && value !== other;
  });
}

/** A function drawn from `random` that meets the options; drawn again until it does. */
export function randomFunction(random: Random, o: FunctionOptions): LogicFunction {
  const rows = 1 << o.inputs.length;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const order = random.shuffle(Array.from({ length: rows }, (_, row) => row));
    const values: LogicBit[] = Array(rows).fill('0');
    const d = o.dontCares ?? 0;
    order.slice(0, d).forEach((row) => (values[row] = '-'));
    const rest = order.slice(d);
    if (o.ones) {
      const count = random.int(o.ones[0], Math.min(o.ones[1], rest.length));
      rest.slice(0, count).forEach((row) => (values[row] = '1'));
    } else rest.forEach((row) => (values[row] = random.chance(0.5) ? '1' : '0'));
    const f: LogicFunction = { inputs: o.inputs, ...(o.name ? { name: o.name } : {}), values };
    if ((o.notConstant ?? true) && (!ones(f).length || !zeros(f).length)) continue;
    if ((o.allInputs ?? true) && !o.inputs.every((_, k) => dependsOn(f, k))) continue;
    if (o.cyclic && !cyclic(f)) continue;
    if (o.minPrimes && primes(f).length < o.minPrimes) continue;
    return f;
  }
  throw new Error('No function meets the options.');
}

/**
 * A random expression over `inputs` with about `operators` operators of `ops` (AND, OR and NOT
 * by default), every input in it at least once.
 */
export function randomExpression(random: Random, inputs: string[], operators: number, ops: Op[] = ['and', 'or'], negations = 0.3): Expr {
  for (let attempt = 0; attempt < 500; attempt++) {
    const build = (budget: number): Expr => {
      if (budget <= 0) {
        const leaf = v(random.pick(inputs));
        return random.chance(negations) ? not(leaf) : leaf;
      }
      const op = random.pick(ops);
      const left = random.int(0, budget - 1);
      const e: Expr = { op, of: [build(left), build(budget - 1 - left)] };
      const tidy = op === 'and' || op === 'or' ? joined(op, e.of) : e;
      return random.chance(negations / 2) && tidy.op !== 'not' ? not(tidy) : tidy;
    };
    const e = build(operators);
    if (inputs.every((x) => variables(e).includes(x))) return e;
  }
  throw new Error('No expression over every input.');
}
