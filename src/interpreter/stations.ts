import { formatOf, intOf, representationOf } from './bits';
import { wordBits, writeNumber } from '@sdk/bits';
import type { EditorElement } from '@quantus/circuit/model';
import type { Axis, Change, ChoiceOption, Check, ExpressionForm, GateKind, Named, Plot, Quantity } from '@sdk/checks';
import type { Hint, Station, StationKind, WorkingStep } from '@sdk/model';
import type { Device, Level } from '@sdk/subject';
import type { Localized } from '@sdk/text';
import { PLACEHOLDER } from '@sdk/values';
import { readStation, type Data, type StationRef } from '../format/lesson';
import { chosen, valueAt, type Drawn } from './draw-values';
import { evaluate, holds } from './expression';
import { engineTex, valueTex } from './format';
import { formulaLatex, formulaNames, parseFormula, symKey } from './formula';
import { FIELD_UNITS } from './layout';
import { exampleOf, formOf, functionIn, tex as logicTex, type LogicValue } from './logic';
import type { Locales } from './locales';
import { pictureOf } from './pictures';
import { derivedWorking } from './workings';
import { scopeOf } from './scope';
import { hasKey, perLanguage, textFor, textOf, type TextScope } from './texts';
import type { NumberValue, Value } from './values';

/**
 * The stations of a sheet (spec/lesson.md § Stations): each registry kind built from its YAML
 * fields, with what the app derives (titles from the quantity, the Lösungsweg and the solution
 * from `formula`, Given's decoys, shuffled options, `after` locks); `when:` leaves one out, its
 * texts are keys, its hints three. The kinds of the logic values and the station blocks that work
 * out more (pictures, readings, catalogues) come with their values and blocks.
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** What a station is built with. */
export interface StationContext {
  drawn: Drawn;
  locales: Locales;
  scope: TextScope;
  /** The sheet's circuit, laid out: what stations about its parts read. */
  elements: EditorElement[];
}

/** What a kind gives of a station: its code and check, and the texts it brings where the lesson writes none. */
interface KindResult {
  kind: StationKind;
  check: Check;
  /** App keys (`app.given`) under which its default title, question, solution and hints are. */
  appTexts?: string;
  title?: Localized;
  solution?: Localized;
  placeholder?: string;
  working?: WorkingStep[];
  /** The hint `formula`: the formula as an equation in symbols. */
  formula?: string;
  /** Without a solution key: the solution derived (a value's formula worked out). */
  derived?: Localized;
  hints?: Hint[];
  /** More of the station: an explorer's slider and plot, the devices a kind is offered on. */
  more?: Partial<Station>;
  /** `instead: choice`: the options of the choice offered on a phone instead. */
  insteadChoice?: ChoiceOption[];
}

export type KindBuilder = (fields: Data, ctx: StationContext, id: string) => KindResult;

// ---------------------------------------------------------------------------------------------
// Values and quantities

/** The quantities the engine knows, by the unit without its prefix. */
const QUANTITY_OF_UNIT: Record<string, Quantity> = { V: 'voltage', A: 'current', Ω: 'resistance', W: 'power' };

/** The quantity of a value's unit (`mA` is a current), if the engine knows one. */
export function quantityOfUnit(unit: string | undefined): Quantity | undefined {
  if (!unit) return undefined;
  if (QUANTITY_OF_UNIT[unit]) return QUANTITY_OF_UNIT[unit];
  const prefixed = /^[pnuµmkMG](.+)$/.exec(unit);
  return prefixed ? QUANTITY_OF_UNIT[prefixed[1]] : undefined;
}

/** The letter of a quantity. */
export const LETTER: Record<Quantity, string> = { voltage: 'U', current: 'I', resistance: 'R', power: 'P' };

/** The value a field names: a word value holding a value's name (`of: asks`) stands for that value. */
export function valueName(name: unknown, drawn: Drawn): string {
  if (typeof name !== 'string') throw new Error(`no value name: ${String(name)}`);
  const held = drawn.values[name];
  return held?.kind === 'word' && drawn.values[held.word] ? held.word : name;
}

/** A value by its name, which must be a number. */
function numberValue(name: string, drawn: Drawn): NumberValue {
  const value = valueAt(drawn, name);
  if (value?.kind !== 'number') throw new Error(`${name} is no number`);
  return value;
}

/** A value's symbol, LaTeX: its own, else its name. */
const symbolOf = (name: string, drawn: Drawn): string => {
  const value = valueAt(drawn, name);
  return (value?.kind === 'number' || value?.kind === 'list' ? value.symbol : undefined) ?? name;
};

/** The quantity a word or a value stands for: `current`, or a value whose unit is a current. */
function quantityOf(fields: Data, ofName: string | undefined, drawn: Drawn): Quantity | undefined {
  if (typeof fields.quantity === 'string') {
    const word = drawn.values[fields.quantity];
    const q = word?.kind === 'word' ? word.word : fields.quantity;
    if (['current', 'voltage', 'power', 'resistance'].includes(q)) return q as Quantity;
    const named = valueAt(drawn, q);
    if (named?.kind === 'number') return quantityOfUnit(named.unit);
  }
  if (ofName) {
    const value = valueAt(drawn, ofName);
    if (value?.kind === 'number') return quantityOfUnit(value.unit);
  }
  return undefined;
}

/** A value with its unit as Quantus reads it: what a check or the working is given. */
const engineOf = (value: Value) => (value.kind === 'number' ? engineTex(value) : '');

/** `change` as the check's changes: a field set, a part taken out or bridged. */
export function changesOf(change: unknown, drawn: Drawn): Change[] {
  if (!isMap(change)) return [];
  const byPart = new Map<string, Change>();
  for (const [target, what] of Object.entries(change)) {
    const [named, field] = target.split('.');
    // A part named by a value: a part (`parallel-part`) or a word.
    const value = /^[a-z]/.test(named) ? valueAt(drawn, named) : undefined;
    const part = value?.kind === 'record' && value.id ? value.id : value?.kind === 'word' ? value.word : named;
    const entry = byPart.get(part) ?? { part };
    if (!field) {
      if (what === 'remove') entry.remove = true;
      else if (what === 'bridge') entry.bridge = true;
      else throw new Error(`change ${target}: remove or bridge`);
    } else {
      const value = evaluate(chosen(what, drawn) as string | number, drawn.values);
      if (value.kind !== 'number') throw new Error(`change ${target}: no number`);
      const unit = FIELD_UNITS[field];
      entry.set = { ...entry.set, [field]: engineTex({ ...value, ...(unit ? { unit } : {}) } as NumberValue) };
    }
    byPart.set(part, entry);
  }
  return [...byPart.values()];
}

/** The symbol of a part's quantity: its letter, indexed by the part where the part's id has more than a letter (`I_{1}` at R1). */
export function partSymbol(part: string, quantity: Quantity): string {
  const index = part.length > 1 ? part.replace(/^[A-Z]/, '') : '';
  return index ? `${LETTER[quantity]}_{${index}}` : LETTER[quantity];
}

// ---------------------------------------------------------------------------------------------
// Formulas

/** A formula as written: its right side (`r = u / i` names the left side too). */
const rightSide = (formula: string) => formula.replace(/^\s*[a-z_][a-z0-9_]*\s*=(?!=)\s*/, '');

/** A formula's LaTeX in symbols: each value as `\sym{name}`. */
function symbolic(formula: string, drawn: Drawn): string {
  const tree = parseFormula(rightSide(formula));
  return formulaLatex(
    tree,
    (name) => `\\sym{${symKey(name)}}`,
    (name) => sumOf(name, drawn, (k) => `\\sym{${symKey(name)}_${k}}`),
  );
}

/** A list value's sum written out, item by item. */
function sumOf(name: string, drawn: Drawn, item: (k: number) => string): string | undefined {
  const list = valueAt(drawn, name);
  if (list?.kind !== 'list') return undefined;
  return list.items.map((_, k) => item(k + 1)).join(' + ');
}

/** The working of a value station: its formula with the values put in, worked out by the engine. */
export function workingOf(of: string, formula: string, drawn: Drawn, unit?: string): WorkingStep {
  const tree = parseFormula(rightSide(formula));
  const values: Record<string, string> = {};
  const names: Record<string, string> = { [symKey(of)]: symbolOf(of, drawn) };
  // Quantus knows no currency: with money in it, every value goes in as a plain number, the result in its own unit.
  const unitOf = (name: string) => {
    const value = valueAt(drawn, name);
    return value?.kind === 'number' ? value.unit : value?.kind === 'list' ? value.unit : undefined;
  };
  const plain = [of, ...formulaNames(tree)].some((name) => isMoney(unitOf(name)));
  const put = (value: Value) => (value.kind !== 'number' ? '' : plain ? (value.exact ?? String(value.value)) : engineOf(value));
  for (const name of formulaNames(tree)) {
    const value = valueAt(drawn, name);
    if (!value) continue;
    if (value.kind === 'number') values[symKey(name)] = put(value);
    else if (value.kind === 'list')
      value.items.forEach((item, k) => {
        values[`${symKey(name)}_${k + 1}`] = put(item);
        names[`${symKey(name)}_${k + 1}`] = (item.kind === 'number' && item.symbol) || (value.symbol ?? name).replace(/#/g, String(k + 1));
      });
    names[symKey(name)] = symbolOf(name, drawn);
  }
  // A share in percent is worked out in percent too, as money is in its own unit.
  const own = unit ?? (plain ? (isMoney(unitOf(of)) ? '€' : unitOf(of)) : unitOf(of) === '%' ? '%' : undefined);
  return { quantity: symKey(of), formula: symbolic(formula, drawn), ...(Object.keys(values).length ? { values } : {}), names, ...(own ? { unit: own } : {}) };
}

/** The solution a value station derives: its formula with the values put in. */
/** What a formula gives a station: its working, the equation its hint `formula` shows, its solution. */
export function formulaParts(key: string, formula: string, ctx: StationContext, unit?: string) {
  return { working: [workingOf(key, formula, ctx.drawn, unit)], formula: `\\sym{${symKey(key)}} = ${symbolic(formula, ctx.drawn)}`, derived: derivedSolution(key, formula, ctx) };
}

function derivedSolution(of: string, formula: string, ctx: StationContext): Localized {
  const tree = parseFormula(rightSide(formula));
  return perLanguage(ctx.scope, (language) => {
    // A negative value put in stands in brackets: $R_2 \cdot \left(-14\,\mathrm{A}\right)$.
    const write = (name: string) => {
      const value = valueAt(ctx.drawn, name);
      if (value?.kind !== 'number') return `\\sym{${symKey(name)}}`;
      return value.value < 0 ? `\\left(${valueTex(value, language)}\\right)` : valueTex(value, language);
    };
    const sum = (name: string) => {
      const list = valueAt(ctx.drawn, name);
      return list?.kind === 'list' ? list.items.map((item) => (item.kind === 'number' ? valueTex(item, language) : '')).join(' + ') : undefined;
    };
    return `$\\sym{${symKey(of)}} = ${formulaLatex(tree, write, sum)}$`;
  });
}

// ---------------------------------------------------------------------------------------------
// The kinds

/** The values a list field names, each a value's name, a switch resolved. */
const namesIn = (list: unknown, drawn: Drawn): unknown[] => {
  const resolved = chosen(list, drawn);
  return Array.isArray(resolved) ? resolved : resolved === undefined ? [] : [resolved];
};

/** The app's decoys of Given: U, I, R, P where the sheet's values are of those quantities. */
function givenDecoys(drawn: Drawn, taken: Set<string>): Named[] {
  const quantities = new Set(Object.values(drawn.values).flatMap((v) => (v.kind === 'number' ? [quantityOfUnit(v.unit)] : [])));
  if (![...quantities].some(Boolean)) return [];
  return (['voltage', 'current', 'resistance', 'power'] as Quantity[])
    .map((q) => LETTER[q])
    .filter((letter) => !taken.has(letter))
    .map((letter) => {
      const named = Object.entries(drawn.values).find(([, v]) => v.kind === 'number' && v.symbol === letter);
      return { id: named ? named[0] : letter.toLowerCase(), symbol: letter };
    });
}

/** Whether a unit is money. */
const isMoney = (unit: string | undefined) => !!unit && (unit === '€' || unit === 'ct' || unit.startsWith('€/'));

export const KINDS: Record<string, KindBuilder> = {
  given: (fields, { drawn, scope }) => {
    const entries = namesIn(fields.values, drawn);
    const items: { name: string; value: Value }[] = [];
    for (const entry of entries) {
      const spec = isMap(entry) ? entry : { of: entry };
      const name = valueName(spec.of, drawn);
      const value = valueAt(drawn, name);
      if (!value) throw new Error(`given: no value ${name}`);
      if (value.kind === 'list') {
        let list = value.items.map((item, k) => ({ item, k }));
        if (spec['leave-out'] === 'last') list = list.slice(0, -1);
        if (spec['leave-out'] === 'first') list = list.slice(1);
        if (spec.only === 'last') list = list.slice(-1);
        if (spec.only === 'first') list = list.slice(0, 1);
        for (const { item, k } of list)
          items.push({ name: `${name}_${k + 1}`, value: { ...(item as NumberValue), symbol: (item.kind === 'number' && item.symbol) || (value.symbol ?? name).replace(/#/g, String(k + 1)) } });
      } else if (value.kind !== 'number' || !value.from) items.push({ name, value });
    }
    const symbols: Named[] = items.map(({ name, value }) => ({ id: symKey(name), symbol: (value.kind === 'number' && value.symbol) || name }));
    // Equal values the text gives once (R_1 = R_2 = R_3 = 47 Ω): one value, each of their names right.
    const groups: { names: string[]; value: Value }[] = [];
    for (const { name, value } of items) {
      const same = groups.find((g) => g.value.kind === 'number' && value.kind === 'number' && g.value.value === value.value && g.value.unit === value.unit);
      if (same) same.names.push(name);
      else groups.push({ names: [name], value });
    }
    // A decoy written as a symbol goes by the value of that symbol, where the sheet has one (U_Kl asked later).
    const decoyId = (symbol: string) => {
      const named = Object.entries(drawn.values).find(([, v]) => v.kind === 'number' && v.symbol === symbol);
      return named ? symKey(named[0]) : symbol.toLowerCase();
    };
    const decoys = Array.isArray(fields.decoys) ? (fields.decoys as string[]).map((symbol) => ({ id: decoyId(symbol), symbol })) : givenDecoys(drawn, new Set(symbols.map((s) => s.symbol[0])));
    return {
      kind: 'A5',
      appTexts: 'app.given',
      check: {
        type: 'assign',
        symbols: [...symbols, ...decoys.filter((d) => !symbols.some((s) => s.id === d.id || s.symbol === d.symbol))],
        items: groups.map(({ names, value }) => ({
          value: perLanguage(scope, (language) => (value.kind === 'number' ? valueTex(value, language) : '')),
          answers: names.map(symKey),
          ...(value.kind === 'number' && isMoney(value.unit) ? { currency: true } : {}),
        })),
      },
    };
  },
  asked: (fields, { drawn }) => {
    const quantities: Named[] = namesIn(fields.values, drawn).flatMap((entry) => {
      const name = valueName(isMap(entry) ? entry.of : entry, drawn);
      const value = valueAt(drawn, name);
      // A list value: a line for each item.
      if (value?.kind === 'list') return value.items.map((item, k) => ({ id: `${symKey(name)}_${k + 1}`, symbol: (item.kind === 'number' && item.symbol) || (value.symbol ?? name).replace(/#/g, String(k + 1)) }));
      // `names`: the symbols also taken for it (B12's U_q for U_0).
      const names = isMap(entry) && Array.isArray(entry.names) ? { names: entry.names.map(String) } : {};
      return [{ id: symKey(name), symbol: symbolOf(name, drawn), ...names }];
    });
    return { kind: 'A28', appTexts: 'app.asked', check: { type: 'asked', quantities }, placeholder: quantities[0]?.symbol };
  },
  own: () => ({ kind: 'A11', appTexts: 'app.own', check: { type: 'own' }, placeholder: PLACEHOLDER.voltage }),
  milliamperes: (fields, { drawn }) => {
    const of = valueName(fields.of ?? 'i', drawn);
    const value = numberValue(of, drawn);
    return {
      kind: 'A14',
      appTexts: 'app.milliamperes',
      check: typeof fields.part === 'string' ? { type: 'value', part: fields.part, quantity: 'current', unit: 'mA' } : { type: 'value', expected: engineOf(value), unit: 'mA' },
      placeholder: '250mA',
      working: [{ quantity: symKey(of), formula: `\\sym{${symKey(of)}}`, values: { [symKey(of)]: engineOf(value) }, names: { [symKey(of)]: symbolOf(of, drawn) }, unit: 'mA' }],
    };
  },
  value: (fields, ctx) => {
    const { drawn } = ctx;
    const of = typeof fields.of === 'string' ? valueName(fields.of, drawn) : undefined;
    const quantity = quantityOf(fields, of, drawn);
    const changes = changesOf(chosen(fields.change, drawn, true), drawn);
    const formula = typeof fields.formula === 'string' ? fields.formula : undefined;
    const value = of ? valueAt(drawn, of) : undefined;
    const unit = typeof fields.unit === 'string' ? fields.unit : undefined;
    const key = of ?? (quantity ? LETTER[quantity].toLowerCase() : 'x');
    const more = {
      ...(typeof fields.tolerance === 'number' ? { tolerance: fields.tolerance } : {}),
      ...(typeof fields.factor === 'number' ? { factor: fields.factor } : {}),
      ...(fields.signed === true ? { signed: true } : {}),
      ...(unit ? { unit } : {}),
      ...(changes.length ? { changes } : {}),
      ...(typeof fields.times === 'number' ? { times: fields.times } : {}),
    };
    let check: Check;
    if (typeof fields.part === 'string') {
      if (!quantity) throw new Error(`value ${key}: no quantity at part ${fields.part}`);
      check = { type: 'value', part: fields.part, quantity, ...more };
    } else if (typeof fields.between === 'string') check = { type: 'value', between: fields.between, ...more };
    else {
      const expected = fields.expected !== undefined ? evaluate(chosen(fields.expected, drawn) as string, drawn.values) : value;
      if (expected?.kind !== 'number') throw new Error(`value ${key}: nothing to check against`);
      const withUnit = { ...expected, unit: expected.unit ?? (value?.kind === 'number' ? value.unit : undefined) } as NumberValue;
      const money = isMoney(withUnit.unit);
      check = { type: 'value', expected: money ? String(withUnit.value) : engineOf(withUnit), ...more, ...(money ? { currency: true } : {}) };
    }
    const kind: StationKind = changes.length ? 'A22' : unit ? 'A14' : 'A10';
    const scope = ctx.scope;
    const title = quantity
      ? perLanguage(scope, (language) => `${textFor(scope, `app.quantity.${quantity}`)[language] ?? ''} $${'\\sym{' + symKey(key) + '}'}$`)
      : perLanguage(scope, () => `$\\sym{${symKey(key)}}$`);
    return {
      kind,
      check,
      title,
      ...(quantity ? { placeholder: PLACEHOLDER[quantity] } : {}),
      ...(formula ? formulaParts(key, formula, ctx, unit) : {}),
    };
  },
  choice: (fields, ctx, id) => {
    const { drawn, scope } = ctx;
    const written = (Array.isArray(fields.options) ? fields.options : []) as Data[];
    let options: ChoiceOption[] = written
      .filter((option) => option.when === undefined || holds(option.when as string, drawn.values))
      .map((option) => {
        const oid = String(option.id);
        const right = option.right === undefined ? false : typeof option.right === 'boolean' ? option.right : holds(option.right as string, drawn.values);
        const whyKey = typeof option.why === 'string' ? option.why : `${id}.why.${oid}`;
        const why = !right && hasKey(scope, whyKey) ? textFor(scope, whyKey) : undefined;
        const picture = typeof option.picture === 'string' ? pictureOf(option.picture, drawn) : undefined;
        return { id: oid, text: textFor(scope, typeof option.text === 'string' ? option.text : `${id}.option.${oid}`), right, ...(why ? { why } : {}), ...(picture ? { picture } : {}) };
      });
    if (typeof fields.sample === 'number') {
      const wrong = drawn.random.shuffle(options.filter((o) => !o.right)).slice(0, fields.sample);
      options = options.filter((o) => o.right || wrong.includes(o));
    }
    if (fields.shuffle !== false) options = drawn.random.shuffle(options);
    const rights = options.filter((o) => o.right).length;
    if (fields.multiple === true ? rights < 1 : rights !== 1) throw new Error(`choice ${id}: ${rights} options right`);
    return { kind: 'A6', check: { type: 'choice', options, ...(fields.multiple === true ? { multiple: true } : {}) } };
  },
  tendency: (fields, ctx) => {
    const { drawn } = ctx;
    const changes = changesOf(chosen(fields.change, drawn, true), drawn);
    // A symbol the part's id does not give (the LED's U_F): `symbols: { LED.voltage: U_F }`.
    const own = isMap(fields.symbols) ? (fields.symbols as Record<string, string>) : {};
    const quantities = namesIn(fields.ask, drawn).map((entry) => {
      const [part, quantity] = String(entry).split('.') as [string, Quantity];
      const symbol = own[String(entry)] ?? partSymbol(part, quantity);
      return { id: `${part}-${quantity}`, symbol, part, quantity };
    });
    return { kind: 'A7', appTexts: 'app.tendency', check: { type: 'tendency', changes, quantities: drawn.random.shuffle(quantities) } };
  },
  arrows: (fields, ctx) => {
    // The current arrows drawn already: as written (`{ id, forward }`), or in random directions on the parts listed (one a branch) or on every part.
    const listed = Array.isArray(fields.given) ? (fields.given as (string | { id: string; forward: boolean })[]) : fields.given === 'random' ? ctx.elements.filter((e) => e.kind !== 'wire').map((e) => e.id) : [];
    const given = listed.length ? listed.map((g) => (typeof g === 'string' ? { id: g, forward: ctx.drawn.random.chance(0.5) } : { id: g.id, forward: g.forward })) : undefined;
    return {
      kind: 'A2',
      check: {
        type: 'arrows',
        currents: fields.currents === true,
        voltages: fields.voltages === true,
        system: (fields.system as 'consumer' | 'generator') ?? 'consumer',
        // A span between two terminals, `A-B`, by the name the figure gives it.
        ...(Array.isArray(fields.spans) ? { spans: (fields.spans as string[]).map((s) => s.replace(/^(\w+)-(\w+)$/, 'U_{\\mathrm{$1$2}}')) } : {}),
        ...(given ? { given } : {}),
      },
    };
  },
  junctions: () => ({ kind: 'A3', check: { type: 'junctions' } }),
  loops: () => ({ kind: 'A4', check: { type: 'loops' } }),
  balance: () => ({ kind: 'A13', check: { type: 'balance' } }),
  signs: (fields) => ({ kind: 'A8', check: { type: 'signs', rule: fields.rule as 'junction' | 'loop', index: Number(fields.index ?? 0) } }),
  equation: (fields, { drawn }) => {
    // Every value with a symbol, in SI units from its unit, as the engine takes them.
    const values: Record<string, string> = {};
    // Not a primed one (B12's R_L' of the other load): the engine reads no prime in an equation.
    for (const value of Object.values(drawn.values)) if (value.kind === 'number' && value.symbol && !value.symbol.includes("'")) values[value.symbol] = siOf(value);
    const expected = namesIn(fields.expected, drawn).map(String);
    return {
      kind: 'A9',
      check: {
        type: 'equation',
        ...(Array.isArray(fields.rules) ? { rules: fields.rules as ('junction' | 'loop')[] } : {}),
        ...(expected.length ? { expected } : {}),
        ...(isMap(fields.definitions) ? { definitions: fields.definitions as Record<string, string> } : {}),
        values,
        ...(typeof fields['solved-for'] === 'string' ? { solvedFor: fields['solved-for'] } : {}),
      },
      // Checked against a formula: that formula is its working, as written (B12's U_0).
      ...(expected.length && !Array.isArray(fields.rules) ? { working: [{ line: expected[0] }] } : {}),
    };
  },
  table: (fields, { elements }) => {
    // Every resistor of the circuit where no rows are written; each by its symbol, R_{1}.
    const parts = Array.isArray(fields.rows) ? (fields.rows as string[]) : elements.filter((e) => e.kind === 'resistor').map((e) => e.id).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const rows = parts.map((part) => ({ part, symbol: partSymbol(part, 'resistance') }));
    return { kind: 'A12', check: { type: 'table', rows, quantities: (fields.quantities ?? ['voltage', 'current', 'power']) as Quantity[] } };
  },
  reduce: (fields) => ({ kind: 'A16', check: { type: 'reduce', source: String(fields.source) } }),
  sketch: (fields, { drawn }) => ({
    kind: 'A20',
    check: { type: 'sketch', plot: plotOf(fields.plot as Data, drawn), xs: (fields.xs ?? []) as number[], tolerance: typeof fields.tolerance === 'number' ? fields.tolerance : 0.1 },
  }),
  order: (fields, { drawn, scope }, id) => {
    const steps = ((fields.steps ?? []) as string[]).map((step) => ({ id: step, text: textFor(scope, `${id}.step.${step}`) }));
    const free = Array.isArray(fields.free) ? (fields.free as [string, string][]) : undefined;
    let start = drawn.random.shuffle(steps.map((s) => s.id));
    const right = (order: string[]) => order.every((s, k) => s === steps[k].id || (free ?? []).some(([a, b]) => (a === s && b === steps[k].id) || (b === s && a === steps[k].id)));
    if (steps.length > 1 && right(start)) start = [...start.slice(1), start[0]];
    return { kind: 'A23', check: { type: 'order', steps, ...(free ? { free } : {}), start } };
  },
};

/**
 * A plot as written: `curve` an expression in `x` over the sheet's values, its axes with their
 * symbols, units and bounds (expressions); as the engine samples it, LaTeX in plain numbers.
 */
export function plotOf(spec: Data, drawn: Drawn): Plot {
  const curve = parseFormula(String(spec.curve ?? spec.latex));
  const latex = formulaLatex(curve, (name) => {
    if (name === 'x') return 'x';
    const value = valueAt(drawn, name);
    if (value?.kind !== 'number') throw new Error(`the plot: ${name} is no number`);
    return `\\left(${value.exact && value.exact.includes('/') ? `\\frac{${value.exact.split('/')[0]}}{${value.exact.split('/')[1]}}` : String(value.value)}\\right)`;
  });
  const bound = (x: unknown) => {
    const value = evaluate(x as string | number, drawn.values);
    if (value.kind !== 'number') throw new Error('the plot: a bound is no number');
    return value.value;
  };
  const axis = (a: Data): Axis => ({ symbol: String(a.symbol), unit: String(a.unit ?? ''), min: bound(a.min ?? 0), max: bound(a.max) });
  return { latex, x: axis(spec.x as Data), y: axis(spec.y as Data) };
}

/** A number a field gives: a number or an expression. */
function numberOf(field: unknown, drawn: Drawn): number {
  const value = evaluate(field as string | number, drawn.values);
  if (value.kind !== 'number') throw new Error(`${String(field)} is no number`);
  return value.value;
}

/** The logic function a station's field names. */
const fnOf = (fields: Data, drawn: Drawn) => functionIn(valueAt(drawn, String(fields.function)), String(fields.function));

/** The logic kinds (A25, A29–A34), each over the function its `function` names. */
const LOGIC_KINDS: Record<string, KindBuilder> = {
  'truth-table': (fields, { drawn }) => ({
    kind: 'A25',
    check: {
      type: 'truthTable',
      function: fnOf(fields, drawn),
      ...(Array.isArray(fields.columns) ? { columns: (fields.columns as string[]).map((c) => ({ latex: c })) } : {}),
      ...(Array.isArray(fields.given) ? { given: (fields.given as unknown[]).map(String) } : {}),
    },
  }),
  'kv-fill': (fields, { drawn }) => ({
    kind: 'A29',
    check: { type: 'kvFill', function: fnOf(fields, drawn), ...(Array.isArray(fields.given) ? { given: (fields.given as unknown[]).map((r) => numberOf(r, drawn)) } : {}) },
  }),
  'kv-blocks': (fields, { drawn }) => ({
    kind: 'A30',
    check: { type: 'kvBlocks', function: fnOf(fields, drawn), form: (fields.form as 'dnf' | 'knf') ?? 'dnf', ...(fields.minimal === true ? { minimal: true } : {}) },
  }),
  expression: (fields, { drawn }) => {
    const value = valueAt(drawn, String(fields.function)) as LogicValue;
    const form = formOf(fields.form);
    return { kind: 'A31', check: { type: 'expression', function: fnOf(fields, drawn), form: form as ExpressionForm, example: logicTex(exampleOf(value, form)) } };
  },
  terms: (fields, { drawn }) => ({
    kind: 'A32',
    check: { type: 'terms', function: fnOf(fields, drawn), form: (fields.form as 'dnf' | 'knf') ?? 'dnf', asked: (fields.asked as 'primes') ?? 'primes' },
  }),
  'qmc-table': (fields, { drawn }) => ({ kind: 'A33', check: { type: 'qmcTable', function: fnOf(fields, drawn) } }),
  gates: (fields, { drawn }) => {
    const value = valueAt(drawn, String(fields.function)) as LogicValue;
    const palette = (Array.isArray(fields.palette) ? fields.palette : ['and', 'or', 'not']) as GateKind[];
    const form = palette.includes('nand') && !palette.includes('and') ? 'nandOnly' : palette.includes('nor') && !palette.includes('or') ? 'norOnly' : 'any';
    return {
      kind: 'A34',
      check: {
        type: 'gates',
        function: fnOf(fields, drawn),
        palette,
        ...(typeof fields['max-gates'] === 'number' ? { maxGates: fields['max-gates'] } : {}),
        ...(typeof fields['max-levels'] === 'number' ? { maxLevels: fields['max-levels'] } : {}),
        example: logicTex(exampleOf(value, form)),
      },
    };
  },
};
/** The number stations: A26 a number written in a format, A35 a row of bits added or subtracted. */
const NUMBER_KINDS: Record<string, KindBuilder> = {
  number: (fields, { drawn }) => {
    const format = formatOf(fields.format, drawn);
    const n = intOf(fields.value, drawn);
    const from = isMap(fields.from) ? formatOf(fields.from, drawn) : undefined;
    return {
      kind: 'A26',
      check: { type: 'number', value: String(n), format, ...(from ? { from: { digits: writeNumber(n, from), format: from } } : {}) },
    };
  },
  'bit-row': (fields, { drawn }) => {
    const width = fields.width === undefined ? 8 : intOf(fields.width, drawn);
    const representation = representationOf(fields.representation ?? 'twos-complement') as 'unsigned' | 'twosComplement';
    const bits = (x: unknown) => {
      const named = typeof x === 'string' ? valueAt(drawn, x) : undefined;
      return named?.kind === 'digits' && named.base === 2 ? named.digits.padStart(width, '0') : wordBits(intOf(x, drawn), width, representation);
    };
    const asked = (Array.isArray(fields.asked) ? fields.asked : ['carries', 'result', 'flags']) as ('carries' | 'result' | 'flags')[];
    return { kind: 'A35', check: { type: 'bitRow', a: bits(fields.a), b: bits(fields.b), operation: (fields.operation as 'add' | 'subtract') ?? 'add', width, representation, asked } };
  },
};

Object.assign(KINDS, LOGIC_KINDS, NUMBER_KINDS);

/** SI factors of the units A9 converts (the lesson writes s in km, the engine takes m). */
export const SI: Record<string, number> = { km: 1000, mm: 0.001, cm: 0.01, h: 3600, min: 60, kWh: 3.6e6, Wh: 3600, MJ: 1e6, kJ: 1000, g: 0.001, 'km/h': 1 / 3.6, mA: 0.001, kΩ: 1000, MΩ: 1e6, mV: 0.001, kV: 1000, kW: 1000, mW: 0.001, '%': 0.01 };

/** A value in SI units, as A9's `values` take it. */
export function siOf(value: NumberValue): string {
  const factor = (value.unit ? SI[value.unit] : undefined) ?? 1;
  return String(Number((value.value * factor).toPrecision(15)));
}

/** The station kinds this app builds. */
export const builtKinds = () => Object.keys(KINDS);

// ---------------------------------------------------------------------------------------------
// A station

/** A hint as written: a key, a key with its topic, or `formula`. */
function hintOf(written: unknown, ctx: StationContext, formula: string | undefined): Hint {
  // `formula`, or `{ text: formula, card }`: the station's formula, with a card.
  // Its card may be a switch (B12's thevenin or norton, by variant).
  const chosenCard = isMap(written) ? chosen(written.card, ctx.drawn) : undefined;
  const card = typeof chosenCard === 'string' ? { card: chosenCard } : {};
  if (written === 'formula' || (isMap(written) && written.text === 'formula')) {
    if (!formula) throw new Error('the hint formula: the station has no formula');
    return { text: perLanguage(ctx.scope, () => `$${formula}$`), ...card };
  }
  if (typeof written === 'string') return { text: textFor(ctx.scope, written) };
  if (isMap(written) && typeof written.text === 'string') return { text: textFor(ctx.scope, written.text), ...card };
  throw new Error(`a hint is a key, { text, card } or formula`);
}

/** A key the station's texts default to (`<id>.question`), if the locales have it. */
const ownKey = (scope: TextScope, key: string) => (hasKey(scope, key) ? key : undefined);

/** The fields of a station as written, each switch resolved; `change` and the like keep their maps. */
const MAP_FIELDS = new Set(['change', 'symbols', 'slider', 'plot', 'definitions', 'pair', 'equation', 'readings', 'catalogue', 'format', 'from']);
function resolvedFields(fields: Data, drawn: Drawn): Data {
  const body = chosen(fields, drawn, true) as Data;
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, key === 'instead' || key === 'hints' || key === 'options' ? value : chosen(value, drawn, MAP_FIELDS.has(key))]));
}

/**
 * A station built from its YAML for the sheet, or null where `when:` leaves it out. `after` is
 * filled in by the sheet. Its keys are relative to the lesson; `{name}` in them writes word values.
 */
export function buildStation(ref: Pick<StationRef, 'kind' | 'fields' | 'id'>, ctx: StationContext): Station | null {
  const { drawn, scope } = ctx;
  const fields = resolvedFields(ref.fields, drawn);
  if (fields.when !== undefined && !holds(fields.when as string, drawn.values)) return null;
  const builder = KINDS[ref.kind];
  if (!builder) throw new Error(`the station kind ${ref.kind} is not drawn by this app yet`);
  const id = ref.id;
  const made = builder(fields, ctx, id);
  const key = (field: string): string | undefined => (typeof fields[field] === 'string' ? (fields[field] as string) : ownKey(scope, `${id}.${field}`));
  const app = (field: string) => (made.appTexts ? textOf(scope, `${made.appTexts}.${field}`) : undefined);

  const titleKey = key('title');
  const title = titleKey ? textFor(scope, titleKey) : (app('title') ?? made.title);
  if (!title) throw new Error(`the station ${id}: no title (${scope.namespace}.${id}.title)`);
  const questionKey = key('question');
  const question = questionKey ? textFor(scope, questionKey) : app('question');
  if (!question) throw new Error(`the station ${id}: no question (${scope.namespace}.${id}.question)`);

  // Three hints: as written, else the station's own keys, else the app's.
  let hints: Hint[];
  if (Array.isArray(fields.hints)) hints = fields.hints.map((h) => hintOf(h, ctx, made.formula));
  else if ([1, 2, 3].every((k) => hasKey(scope, `${id}.hint.${k}`))) hints = [1, 2, 3].map((k) => ({ text: textFor(scope, `${id}.hint.${k}`) }));
  else if (made.appTexts) hints = [1, 2, 3].map((k) => ({ text: textFor(scope, `${made.appTexts}.hint.${k}`) }));
  else throw new Error(`the station ${id}: no hints (${scope.namespace}.${id}.hint.1–3)`);
  if (hints.length !== 3) throw new Error(`the station ${id}: ${hints.length} hints, not three`);

  // A working the app derives (a reduction, a division, a star) comes before the station's own lines.
  const check = made.check.type === 'value' ? made.check : undefined;
  const removed = (check?.changes ?? []).flatMap((c) => (c.remove ? [c.part] : []));
  const asked = check?.part && check.quantity ? { part: check.part, quantity: check.quantity, removed } : check?.between ? { between: check.between, removed } : undefined;
  const working = [...derivedWorking(fields.working, ctx.drawn, asked), ...(made.working ?? [])];

  const solutionKey = key('solution');
  const solution = solutionKey ? textFor(scope, solutionKey) : (app('solution') ?? made.derived ?? hints[2].text);
  const captionKey = key('caption');
  const placeholderKey = typeof fields.placeholder === 'string' ? fields.placeholder : undefined;
  const cards = Array.isArray(fields.cards) ? (fields.cards as string[]) : [...new Set(hints.flatMap((h) => (h.card ? [h.card] : [])))];
  const instead: Station | undefined = made.insteadChoice
    ? { id, kind: 'A6', title, question: textFor(scope, hasKey(scope, `${id}.instead.question`) ? `${id}.instead.question` : 'app.gates.question'), check: { type: 'choice', options: made.insteadChoice }, hints: hints as Station['hints'], solution }
    : fields.instead !== undefined && typeof fields.instead !== 'string'
      ? insteadOf(fields.instead, id, ctx)
      : undefined;

  return {
    id,
    kind: made.kind,
    title,
    question,
    check: made.check,
    hints: hints as Station['hints'],
    solution,
    ...(working.length ? { working } : {}),
    ...(cards.length ? { cards } : {}),
    ...(Array.isArray(fields.after) ? { after: fields.after as string[] } : {}),
    ...(made.more ?? {}),
    ...(Array.isArray(fields.devices) ? { devices: fields.devices as Device[] } : {}),
    ...(Array.isArray(fields.levels) ? { levels: fields.levels as Level[] } : {}),
    ...(instead ? { instead } : {}),
    ...(captionKey ? { caption: textFor(scope, captionKey) } : {}),
    ...(fields['on-figure'] === true ? { onFigure: true } : {}),
    ...(placeholderKey ? { placeholder: Object.values(textFor(scope, placeholderKey))[0] } : made.placeholder ? { placeholder: made.placeholder } : {}),
    ...(Array.isArray(fields.clips) ? { clips: fields.clips as string[] } : {}),
  };
}

/** The station offered instead: its own id unless it names one, `<id>-instead`. */
function insteadOf(written: unknown, id: string, ctx: StationContext): Station | undefined {
  const { kind, fields } = readStation(written);
  const station = buildStation({ kind, fields, id: typeof fields.id === 'string' ? fields.id : id }, ctx);
  return station ?? undefined;
}

export { scopeOf };
