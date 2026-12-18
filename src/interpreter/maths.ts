import type { ChoiceOption, Check } from '@sdk/checks';
import type { WorkingStep } from '@sdk/model';
import type { Data } from '../format/lesson';
import { chosen, valueAt, type Drawn, type ValueForm } from './draw-values';
import { evaluate } from './expression';
import { valueTex } from './format';
import { bareTex, equationIn, equationTex, sideTex, type Equation } from './equations';
import { formulaLatex, parseFormula, symKey, type Node } from './formula';
import { KINDS, siOf, type KindBuilder } from './stations';
import { perLanguage, textFor } from './texts';
import { number, word, type NumberValue, type RecordValue, type Value } from './values';

/**
 * The maths blocks (spec/lesson.md § Station blocks): the equation template of a task in words
 * (M1), a value; `set-up` (the equation chosen on levels 1–2, typed on 3–4), `probe` (which result
 * passes the check) and `rearrange` (a formula solved for one of its quantities, M2).
 */

/** Both sides with the unknown at `x`, worked out. */
function sidesAt(eq: Equation, values: Record<string, Value>, x: NumberValue): [NumberValue, NumberValue] {
  const at = { ...values, [eq.unknown]: x };
  return [evaluate(eq.left, at) as NumberValue, evaluate(eq.right, at) as NumberValue];
}

export const MATHS_FORMS: Record<string, ValueForm> = {
  /** A linear equation in its unknown, solved exactly: `.x` the solution. */
  equation: (spec, drawn, name) => {
    const o = spec.equation as Data;
    const eq: Equation = { left: String(chosen(o.left, drawn)), right: String(chosen(o.right, drawn)), unknown: String(o.unknown ?? 'x') };
    const difference = (x: number) => evaluate(`(${eq.left}) - (${eq.right})`, { ...drawn.values, [eq.unknown]: number(x, { exact: String(x) }) }) as NumberValue;
    const [d0, d1, d2] = [0, 1, 2].map(difference);
    const slope = d1.value - d0.value;
    if (slope === 0 || Math.abs(d2.value - d0.value - 2 * slope) > 1e-9 * Math.max(1, Math.abs(d0.value), Math.abs(slope))) throw new Error(`${name}: the equation is no linear one in ${eq.unknown}`);
    const x = evaluate('-d0 / (d1 - d0)', { d0, d1 }) as NumberValue;
    const unit = typeof o.unit === 'string' ? o.unit : typeof spec.unit === 'string' ? spec.unit : undefined;
    const solution: NumberValue = { ...x, symbol: eq.unknown, ...(unit ? { unit } : {}) };
    return { kind: 'record', fields: { left: word(eq.left), right: word(eq.right), unknown: word(eq.unknown), x: solution }, equation: eq } as RecordValue;
  },
};

/** The sheet's values by name. */
const look = (drawn: Drawn) => (name: string) => drawn.values[name];

/** The values of the sheet with a symbol, in SI units, as A9 hands them to the engine. */
const siValues = (drawn: Drawn) => Object.fromEntries(Object.values(drawn.values).flatMap((v) => (v.kind === 'number' && v.symbol ? [[v.symbol, siOf(v)]] : [])));

/** The equation a field names. */
const equationOf = (fields: Data, drawn: Drawn) => equationIn(valueAt(drawn, String(fields.equation)), String(fields.equation));

// ---------------------------------------------------------------------------------------------
// Rearranging

const contains = (node: Node, name: string): boolean => {
  switch (node.op) {
    case 'name':
      return node.name === name;
    case 'number':
    case 'word':
      return false;
    case 'neg':
    case 'not':
      return contains(node.of, name);
    case 'call':
      return node.args.some((a) => contains(a, name));
    default:
      return contains(node.left, name) || contains(node.right, name);
  }
};

/**
 * `whole = side` solved for `target`, which `side` holds once: each step undoes the outermost
 * operation around it. The steps, each `target's side = the rest`, the last the target alone.
 */
export function isolate(whole: Node, side: Node, target: string): { left: Node; right: Node }[] {
  const steps: { left: Node; right: Node }[] = [];
  let [left, right] = [side, whole];
  while (!(left.op === 'name' && left.name === target)) {
    if (left.op === 'neg') [left, right] = [left.of, { op: 'neg', of: right }];
    else if (left.op === '+' || left.op === '-' || left.op === '*' || left.op === '/') {
      const inLeft = contains(left.left, target);
      const [a, b] = [left.left, left.right];
      const op = left.op;
      if (inLeft) {
        const undo = { '+': '-', '-': '+', '*': '/', '/': '*' }[op] as '+' | '-' | '*' | '/';
        [left, right] = [a, { op: undo, left: right, right: b }];
      } else if (op === '+') [left, right] = [b, { op: '-', left: right, right: a }];
      else if (op === '*') [left, right] = [b, { op: '/', left: right, right: a }];
      else if (op === '-') [left, right] = [b, { op: '-', left: a, right }];
      else [left, right] = [b, { op: '/', left: a, right }];
    } else if (left.op === '^' && left.right.op === 'number' && contains(left.left, target)) {
      const n = left.right.text;
      [left, right] = [left.left, n === '2' ? { op: 'call', name: 'sqrt', args: [right] } : { op: '^', left: right, right: { op: '/', left: { op: 'number', text: '1' }, right: { op: 'number', text: n } } }];
    } else throw new Error(`rearrange: cannot solve for ${target} past ${left.op}`);
    steps.push({ left, right });
  }
  return steps;
}

// ---------------------------------------------------------------------------------------------
// The blocks

/** The texts of a block: its own keys, as the station's (`<id>.title` …). */
const keysOf = (fields: Data, id: string) => ({
  title: fields.title ?? `${id}.title`,
  question: fields.question ?? `${id}.question`,
  ...(fields.hints === undefined ? { hints: [1, 2, 3].map((k) => `${id}.hint.${k}`) } : {}),
  ...(fields.solution === undefined ? {} : { solution: fields.solution }),
});

export const MATHS_KINDS: Record<string, KindBuilder> = {
  /** A9 on levels 3–4: the equation of the task typed, in symbols or in numbers. */
  'set-up': (fields, ctx) => {
    const { drawn } = ctx;
    const eq = equationOf(fields, drawn);
    const check: Check = { type: 'equation', expected: [equationTex(eq, look(drawn), 'en', 'symbols')], values: siValues(drawn) };
    return {
      kind: 'A9',
      check,
      working: [{ line: equationTex(eq, look(drawn), 'en', 'symbols') }],
      derived: perLanguage(ctx.scope, (language) => `$${equationTex(eq, look(drawn), language, 'numbers')}$`),
      more: { levels: [3, 4] },
    };
  },

  /** A6 on levels 1–2: the equation of the task chosen among the wrong ones, each with its why. */
  'set-up-choice': (fields, ctx, id) => {
    const { drawn, scope } = ctx;
    const eq = equationOf(fields, drawn);
    const shown = (e: Equation) => perLanguage(scope, (language) => `$${equationTex(e, look(drawn), language, 'numbers')}$`);
    const wrong = ((fields.wrong ?? []) as Data[]).map((w, k): ChoiceOption => ({
      id: `wrong${k + 1}`,
      text: shown({ ...eq, left: String(w.left ?? eq.left), right: String(w.right ?? eq.right) }),
      why: textFor(scope, String(w.why ?? `${id}.why.wrong${k + 1}`)),
    }));
    const options = drawn.random.shuffle([{ id: 'right', text: shown(eq), right: true }, ...wrong]);
    return { kind: 'A6', check: { type: 'choice', options }, derived: shown(eq), more: { levels: [1, 2] } };
  },

  /** A6: the solution among others a few steps off, each with its substitution as why it fails. */
  probe: (fields, ctx) => {
    const { drawn, scope } = ctx;
    const eq = equationOf(fields, drawn);
    const x = fields.of !== undefined ? (valueAt(drawn, String(fields.of)) as NumberValue) : eq.x;
    const step = Number(chosen(fields.step, drawn) ?? 1);
    const count = Number(chosen(fields.count, drawn) ?? 2);
    const offsets = drawn.random.shuffle([-3, -2, -1, 1, 2, 3].filter((k) => x.value + k * step > 0)).slice(0, count);
    const candidates = offsets.map((k) => {
      const value = Number((x.value + k * step).toPrecision(12));
      return { ...x, value, exact: String(value) };
    });
    const at = (v: NumberValue, language: string) => bareTex(v, language);
    const pass = (v: NumberValue, language: string) => {
      const [left, right] = sidesAt(eq, drawn.values, v);
      const written = (side: string) => sideTex(side, eq, look(drawn), language, 'numbers', at(v, language));
      const [a, b] = [left, right].map((s) => bareTex({ ...s, unit: x.unit, digits: 8 }, language));
      if (!eq.right.split(/\W/).includes(eq.unknown)) return `$${written(eq.left)} = ${a}${a === b ? '' : ` \\neq ${b}`}$`;
      return `$${written(eq.left)} = ${a}$, $${written(eq.right)} = ${b}$`;
    };
    const options: ChoiceOption[] = drawn.random.shuffle([
      { id: 'right', text: perLanguage(scope, (l) => `$${eq.unknown} = ${at(x, l)}$`), right: true },
      ...candidates.map((v, k) => ({ id: `other${k + 1}`, text: perLanguage(scope, (l) => `$${eq.unknown} = ${at(v, l)}$`), why: perLanguage(scope, (l) => pass(v, l)) })),
    ]);
    return { kind: 'A6', check: { type: 'choice', options }, derived: perLanguage(scope, (l) => pass(x, l)) };
  },

  /** A9: a formula solved for one of its quantities, its steps the working, the value in numbers the solution. */
  rearrange: (fields, ctx) => {
    const { drawn, scope } = ctx;
    const [wholeText, sideText] = String(fields.formula).split('=').map((s) => s.trim());
    const target = String(fields.for);
    const [whole, side] = [parseFormula(wholeText), parseFormula(sideText)];
    // The quantity asked on the left: the formula as written may have it either side.
    const steps = whole.op === 'name' && whole.name === target ? [{ left: whole, right: side }] : isolate(whole, side, target);
    const symbol = (name: string) => {
      const value = valueAt(drawn, name);
      return (value?.kind === 'number' && value.symbol) || name;
    };
    const inSymbols = (n: Node) => formulaLatex(n, symbol);
    const inKeys = (n: Node) => formulaLatex(n, (name) => `\\sym{${symKey(name)}}`);
    const solved = steps[steps.length - 1].right;
    const working: WorkingStep[] = [{ line: `${inKeys(whole)} = ${inKeys(side)}` }, ...steps.map((s) => ({ line: `${inKeys(s.left)} = ${inKeys(s.right)}` }))];
    const result = evaluate(sideOf(solved), drawn.values) as NumberValue;
    const unit = (valueAt(drawn, target) as NumberValue | undefined)?.unit;
    const derived = perLanguage(scope, (language) => `$${symbol(target)} = ${inSymbols(solved)} = ${valueTex({ ...result, ...(unit ? { unit } : {}) }, language)}$`);
    return {
      kind: 'A9',
      check: { type: 'equation', expected: [`${symbol(target)} = ${inSymbols(solved)}`], values: siValues(drawn), solvedFor: symbol(target) },
      working,
      derived,
    };
  },
};

/** A tree back as an expression of the dialect, for the engine to work out. */
function sideOf(node: Node): string {
  switch (node.op) {
    case 'number':
      return node.text;
    case 'name':
      return node.name;
    case 'word':
      return `'${node.word}'`;
    case 'neg':
      return `-(${sideOf(node.of)})`;
    case 'not':
      return `not (${sideOf(node.of)})`;
    case 'call':
      return `${node.name}(${node.args.map(sideOf).join(', ')})`;
    default:
      return `(${sideOf(node.left)}) ${node.op} (${sideOf(node.right)})`;
  }
}

/** A set-up written once is two stations: the choice on levels 1–2, the equation typed on 3–4. */
export const setUpParts = (fields: Data, id: string): { kind: string; fields: Data; id: string }[] => [
  { kind: 'set-up-choice', fields: { ...fields, ...keysOf(fields, id) }, id: `${id}-choice` },
  { kind: 'set-up', fields, id },
];

Object.assign(KINDS, MATHS_KINDS);
