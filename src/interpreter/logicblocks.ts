import type { ChoiceOption, LogicFunction } from '@sdk/checks';
import { bits, covers, functionOf, maxterm, minterm, primes, termOf, type Expr, type Pattern } from '@sdk/logic';
import type { Localized } from '@sdk/text';
import type { Data } from '../format/lesson';
import { chosen, valueAt, type Drawn } from './draw-values';
import { evaluate } from './expression';
import { localized } from './locales';
import { consensus, functionIn, mutationsOf, patternOf, tex, type LogicValue } from './logic';
import { KINDS, type KindBuilder, type StationContext } from './stations';
import { perLanguage, textFor } from './texts';

/**
 * The logic blocks (spec/lesson.md § Station blocks): choices (A6) built from a function or an
 * expression, their wrong options and the why of each worked out: a row's neighbours in the KV
 * map, the setting of a row, an implicant, a consensus, a minterm or maxterm, an operator, a law;
 * and the gates' choice among mutants on a phone.
 */

/** An app text with its `{name}`s filled. */
const app = (ctx: StationContext, key: string, fill: Record<string, string> = {}): Localized =>
  perLanguage(ctx.scope, (language) => Object.entries(fill).reduce((text, [name, value]) => text.split(`{${name}}`).join(value), textFor(ctx.scope, key)[language] ?? ''));

/** Math as an option's text. */
const math = (ctx: StationContext, latex: string): Localized => perLanguage(ctx.scope, () => `$${latex}$`);

/** A whole number a field gives. */
const intOf = (field: unknown, drawn: Drawn) => {
  const value = evaluate(chosen(field, drawn) as string | number, drawn.values);
  if (value.kind !== 'number') throw new Error(`${String(field)} is no number`);
  return value.value;
};

/** The function a field names. */
const fnOf = (field: unknown, drawn: Drawn): LogicFunction => functionIn(valueAt(drawn, String(field)), String(field));

/** The inputs: a list, a value holding one, or the function's. */
function inputsOf(fields: Data, drawn: Drawn): string[] {
  if (fields.function !== undefined) return fnOf(fields.function, drawn).inputs;
  const written = chosen(fields.inputs, drawn);
  if (Array.isArray(written)) return written.map(String);
  const value = valueAt(drawn, String(written));
  if (value?.kind === 'list') return value.items.map((item) => (item.kind === 'word' ? item.word : ''));
  throw new Error('no inputs');
}

/** A term's pattern written as its product. */
const termTex = (pattern: Pattern, inputs: string[]) => tex(termOf(pattern, inputs));

/** The rows on which a two-input operator is 1, `ab` as bits. */
const OPERATOR_ONES: Record<string, string[]> = {
  and: ['11'],
  or: ['01', '10', '11'],
  xor: ['01', '10'],
  xnor: ['00', '11'],
  nand: ['00', '01', '10'],
  nor: ['00'],
  implies: ['00', '01', '11'],
};

/** A row of a table as an option: its name, and its text under `field` as why. */
function rowOption(ctx: StationContext, table: string, row: string, field: string, right: boolean, why?: Localized): ChoiceOption {
  const name = localized(ctx.locales, `table.${table}.${row}.plain`) ?? localized(ctx.locales, `table.${table}.${row}`) ?? { en: row };
  const own = localized(ctx.locales, `table.${table}.${row}.${field}`) ?? why;
  return { id: row, text: name, ...(right ? { right: true } : own ? { why: own } : {}) };
}

/** Rows of a table other than `except`, `count` of them sampled. */
function othersOf(ctx: StationContext, table: string, except: string, count: number): string[] {
  const rows = Object.keys(((ctx.drawn.tables[table] ?? {}).rows ?? {}) as Data).filter((r) => r !== except);
  if (!rows.length) throw new Error(`no table ${table} with other rows than ${except}`);
  return ctx.drawn.random.shuffle(rows).slice(0, count);
}

const gates = KINDS.gates;

export const LOGIC_BLOCKS: Record<string, KindBuilder> = {
  /** A34; with `instead: choice`, on a phone the right circuit chosen among two mutants. */
  gates: (fields, ctx, id) => {
    const made = gates(fields, ctx, id);
    if (fields.instead !== 'choice' || made.check.type !== 'gates') return made;
    const value = valueAt(ctx.drawn, String(fields.function)) as LogicValue;
    return { ...made, insteadChoice: gatesChoice(ctx, value, made.check.example), more: { devices: ['desktop', 'tablet'] } };
  },

  /** Every row one input apart in the KV map; the rows ±1 that are not offered as decoys. */
  'kv-neighbours': (fields, ctx) => {
    const { drawn } = ctx;
    const inputs = inputsOf(fields, drawn);
    const n = inputs.length;
    const row = intOf(fields.row, drawn);
    const near = inputs.map((_, k) => row ^ (1 << (n - 1 - k)));
    const decoys = [row - 1, row + 1].filter((r) => r >= 0 && r < 1 << n && !near.includes(r));
    const options: ChoiceOption[] = drawn.random.shuffle([
      ...near.map((r) => ({ id: `row${r}`, text: math(ctx, String(r)), right: true })),
      ...decoys.map((r) => ({ id: `row${r}`, text: math(ctx, String(r)), why: app(ctx, 'app.logic.neighbours.why', { row: `$${bits(row, n)}$`, other: `$${bits(r, n)}$` }) })),
    ]);
    return { kind: 'A6', check: { type: 'choice', multiple: true, options } };
  },

  /** The inputs' values of a row; decoys: its bits the wrong way round, the last bit flipped. */
  'row-setting': (fields, ctx) => {
    const { drawn } = ctx;
    const inputs = inputsOf(fields, drawn);
    const n = inputs.length;
    const row = intOf(fields.row, drawn);
    const setting = (b: string) => inputs.map((x, k) => `${x} = ${b[k]}`).join(',\\ ');
    const own = bits(row, n);
    const reversed = [...own].reverse().join('');
    const flipped = own.slice(0, -1) + (own.endsWith('1') ? '0' : '1');
    const options: ChoiceOption[] = [{ id: 'right', text: math(ctx, setting(own)), right: true }];
    if (reversed !== own) options.push({ id: 'reversed', text: math(ctx, setting(reversed)), why: app(ctx, 'app.logic.setting.reversed') });
    options.push({ id: 'flipped', text: math(ctx, setting(flipped)), why: app(ctx, 'app.logic.setting.flipped') });
    return { kind: 'A6', check: { type: 'choice', options: drawn.random.shuffle(options) } };
  },

  /** A prime implicant among a smaller implicant within a larger one and a term that covers a 0. */
  implicant: (fields, ctx) => {
    const { drawn } = ctx;
    const f = fnOf(fields.function, drawn);
    const n = f.inputs.length;
    const larger = drawn.random.shuffle(primes(f).filter((p) => p.includes('-')))[0];
    if (!larger) throw new Error('implicant: the function has no prime with a dash (require prime-with-dash)');
    const prime = drawn.random.shuffle(primes(f))[0];
    const dash = larger.indexOf('-');
    const smaller = larger.slice(0, dash) + (drawn.random.chance(0.5) ? '1' : '0') + larger.slice(dash + 1);
    const zero = drawn.random.shuffle(f.values.flatMap((v, r) => (v === '0' ? [r] : [])))[0];
    if (zero === undefined) throw new Error('implicant: the function has no 0');
    const at = drawn.random.int(0, n - 1);
    const none = [...bits(zero, n)].map((c, k) => (k === at ? '-' : c)).join('');
    const options: ChoiceOption[] = [
      { id: 'prime', text: math(ctx, termTex(prime, f.inputs)), right: true },
      ...(smaller !== prime ? [{ id: 'within', text: math(ctx, termTex(smaller, f.inputs)), why: app(ctx, 'app.logic.implicant.within', { term: `$${termTex(larger, f.inputs)}$` }) }] : []),
      { id: 'none', text: math(ctx, termTex(none, f.inputs)), why: app(ctx, 'app.logic.implicant.none', { row: `$${zero}$` }) },
    ];
    if (!covers(none, zero)) throw new Error('implicant: no term covering a 0');
    return { kind: 'A6', check: { type: 'choice', options: drawn.random.shuffle(options) } };
  },

  /** The consensus of a pair of products, and its near miss. */
  consensus: (fields, ctx) => {
    const { drawn } = ctx;
    const [p, q] = (chosen(fields.pair, drawn) as unknown[]).map((x) => valueAt(drawn, String(x)) as LogicValue);
    const inputs = p.function.inputs;
    const [a, b] = [patternOf(p.expr!, inputs), patternOf(q.expr!, inputs)];
    const c = consensus(a, b);
    if (!c) throw new Error('consensus: the pair has none');
    const opposite = [...a].findIndex((x, k) => x !== '-' && b[k] !== '-' && x !== b[k]);
    const decoy = [...c].map((x, k) => (k === opposite ? a[k] : x)).join('');
    const options: ChoiceOption[] = drawn.random.shuffle([
      { id: 'right', text: math(ctx, termTex(c, inputs)), right: true },
      { id: 'kept', text: math(ctx, termTex(decoy, inputs)), why: app(ctx, 'app.logic.consensus.kept') },
    ]);
    return { kind: 'A6', check: { type: 'choice', options } };
  },

  /** A row's minterm; decoys: one input short, and its maxterm. */
  minterm: (fields, ctx) => termChoice(fields, ctx, 'minterm'),
  /** A row's maxterm; decoys: one input short, and its minterm. */
  maxterm: (fields, ctx) => termChoice(fields, ctx, 'maxterm'),

  /** The operator of an expression among `count` others, each with where it is 1. */
  operator: (fields, ctx) => {
    const { drawn } = ctx;
    const e = (valueAt(drawn, String(fields.expression)) as LogicValue).expr!;
    const table = String(chosen(fields.table, drawn) ?? 'operators').replace(/^table\./, '');
    const own = e.op === 'not' ? 'not' : e.op;
    const ones = (row: string) => (OPERATOR_ONES[row] ? app(ctx, 'app.logic.operator.ones', { rows: OPERATOR_ONES[row].map((r) => `$${r}$`).join(', ') }) : undefined);
    const options = [rowOption(ctx, table, own, 'ones', true), ...othersOf(ctx, table, own, Number(fields.count ?? 2)).map((row) => rowOption(ctx, table, row, 'ones', false, ones(row)))];
    return { kind: 'A6', check: { type: 'choice', options: drawn.random.shuffle(options) } };
  },

  /** A law among `count` others, each with what it says. */
  law: (fields, ctx) => {
    const { drawn } = ctx;
    const written = String(chosen(fields.law, drawn));
    const named = valueAt(drawn, written);
    const law = named?.kind === 'record' ? named.id! : named?.kind === 'word' ? named.word : written;
    const table = String(chosen(fields.table, drawn) ?? 'laws').replace(/^table\./, '');
    const options = [rowOption(ctx, table, law, 'says', true), ...othersOf(ctx, table, law, Number(fields.count ?? 2)).map((row) => rowOption(ctx, table, row, 'says', false))];
    return { kind: 'A6', check: { type: 'choice', options: drawn.random.shuffle(options) } };
  },
};

function termChoice(fields: Data, ctx: StationContext, which: 'minterm' | 'maxterm') {
  const { drawn } = ctx;
  const f = fnOf(fields.function, drawn);
  const row = intOf(fields.row, drawn);
  const [own, dual] = which === 'minterm' ? [minterm(f.inputs, row), maxterm(f.inputs, row)] : [maxterm(f.inputs, row), minterm(f.inputs, row)];
  const literals = (own as { of: Expr[] }).of;
  const short = { ...own, of: literals.slice(0, -1) } as Expr;
  const options: ChoiceOption[] = drawn.random.shuffle([
    { id: 'right', text: math(ctx, tex(own)), right: true },
    ...(literals.length > 1 ? [{ id: 'short', text: math(ctx, tex(literals.length === 2 ? literals[0] : short)), why: app(ctx, 'app.logic.term.short') }] : []),
    { id: 'dual', text: math(ctx, tex(dual)), why: app(ctx, `app.logic.term.${which === 'minterm' ? 'maxterm' : 'minterm'}`) },
  ]);
  return { kind: 'A6' as const, check: { type: 'choice' as const, options } };
}

/** On a phone, a gate circuit is chosen: the right one among two mutants of it, each a circuit. */
export function gatesChoice(ctx: StationContext, value: LogicValue, example: string): ChoiceOption[] {
  const f = value.function;
  const expr = value.expr;
  const key = f.values.join('');
  const seen = new Set([key]);
  const mutants: Expr[] = [];
  for (const m of ctx.drawn.random.shuffle(expr ? mutationsOf(expr) : [])) {
    const k = functionOf(m, f.inputs).values.join('');
    if (seen.has(k)) continue;
    seen.add(k);
    mutants.push(m);
  }
  if (mutants.length < 2) throw new Error('gates: fewer than two mutants to choose among');
  const output = f.name ?? 'f';
  return ctx.drawn.random
    .shuffle([
      { id: 'right', latex: example, right: true },
      { id: 'other1', latex: tex(mutants[0]), right: false },
      { id: 'other2', latex: tex(mutants[1]), right: false },
    ])
    .map((option, k) => ({
      id: option.id,
      text: app(ctx, 'app.gates.circuit', { n: String(k + 1) }),
      logic: { inputs: f.inputs, latex: option.latex, output },
      ...(option.right ? { right: true } : { why: app(ctx, 'app.gates.why') }),
    }));
}

Object.assign(KINDS, LOGIC_BLOCKS);
