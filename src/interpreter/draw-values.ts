import type { Random } from '@sdk/random';
import { isNice } from '@sdk/values';
import { scenariosOf, variantsOf, type Data } from '../format/lesson';
import { looksLikeRange, parseRange, rangeValues } from '../format/ranges';
import { evaluate, holds } from './expression';
import { significant } from './format';
import { fieldOf, fromData, number, word, type NumberValue, type Value } from './values';

/**
 * Drawing a sheet's values (spec/lesson.md § Variants, § Scenarios, § Values, § `nice` and
 * `require`): the scenario drawn for the variant, then each value in order, all of them again
 * until what `nice` lists has few digits and every `require` holds, at most 1000 times.
 */

/** How often the values are drawn at most before the sheet is an error card. */
export const MAX_TRIES = 1000;

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** Why a sheet could not be drawn: it names the lesson, the variant and the scenario. */
export class DrawError extends Error {
  constructor(
    readonly where: { file: string; variant: string; scenario?: string },
    readonly why: string,
  ) {
    super(`${where.file}, variant ${where.variant}${where.scenario ? `, scenario ${where.scenario}` : ''}: ${why}`);
  }
}

/** What a sheet is drawn from and what has been drawn so far. */
export interface Drawn {
  /** The lesson (or exam) as data. */
  lesson: Data;
  /** Its id: the namespace of its texts. */
  id: string;
  /** Its file in the pack, for messages. */
  file: string;
  variant: string;
  /** The scenario drawn, with its data; none where the lesson has none. */
  scenario?: { id: string; data: Data };
  /** Every value by name: the variant's fields, `variant`, `scenario` and the values drawn. */
  values: Record<string, Value>;
  random: Random;
  /** The pack's tables by id, the lesson's own among them. */
  tables: Record<string, Data>;
  /** Where the drawn scenario's texts are, if not under the lesson (an exam's part: `motorhome.scenario.b`). */
  scenarioTexts?: string;
}

/** Values an exam binds instead of drawing them (spec/exam.md § `with`, `carry`): lesson values and scenario fields. */
export interface Bound {
  values?: Record<string, Value>;
  scenario?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------------------------
// Switches

/**
 * A field as written for this sheet: a switch (`{ by: asks, r: …, i: … }`, or a map by variant)
 * resolved to its entry. A field whose own value is a map is a switch only with `by:`.
 */
export function chosen(field: unknown, drawn: Drawn, mapValued = false): unknown {
  if (!isMap(field)) return field;
  if ('by' in field && typeof field.by === 'string') {
    const by = drawn.values[field.by];
    const key = by?.kind === 'word' ? by.word : by?.kind === 'record' ? by.id : by?.kind === 'number' ? String(by.value) : undefined;
    if (key !== undefined && key in field && key !== 'by') return chosen(field[key], drawn, mapValued);
    if ('else' in field) return chosen(field.else, drawn, mapValued);
    throw new Error(`a switch by ${field.by} has no entry for ${key ?? 'its value'}`);
  }
  if (mapValued) return field;
  const variants = Object.keys(variantsOf(drawn.lesson));
  const keys = Object.keys(field);
  if (keys.length && keys.every((k) => variants.includes(k) || k === 'else')) return chosen(drawn.variant in field ? field[drawn.variant] : field.else, drawn, mapValued);
  return field;
}

// ---------------------------------------------------------------------------------------------
// Names

/** The value at a dotted name (`scenario.voltages`, `material.rho`), or undefined. */
export function valueAt(drawn: Drawn, name: string): Value | undefined {
  const [first, ...rest] = name.split('.');
  return fieldOf(drawn.values[first], rest);
}

/** A scenario field as written in the YAML (a range stays a string), by its dotted name. */
function rawAt(drawn: Drawn, name: string): unknown {
  const [first, ...rest] = name.split('.');
  if (first !== 'scenario' || !drawn.scenario) return undefined;
  let node: unknown = drawn.scenario.data;
  for (const step of rest) node = isMap(node) ? node[step] : undefined;
  return node;
}

/** A table's row as a value: its fields in the table's units, its name the text `table.<id>.<row>`. */
export function rowValue(drawn: Drawn, table: string, row: string): Value {
  const data = drawn.tables[table];
  if (!data) throw new Error(`no table ${table}`);
  const rows = (data.rows ?? {}) as Record<string, Data>;
  if (!(row in rows)) throw new Error(`the table ${table} has no row ${row}`);
  const units = (data.units ?? {}) as Record<string, string>;
  const fields = Object.fromEntries(
    Object.entries(rows[row] ?? {}).map(([field, x]) => {
      const value = fromData(x);
      return [field, value.kind === 'number' ? { ...value, exact: String(value.value), ...(units[field] ? { unit: units[field] } : {}) } : value];
    }),
  );
  return { kind: 'record', id: row, fields, names: `table.${table}.${row}` };
}

/** The rows of a table, in its order. */
const rowsOf = (drawn: Drawn, table: string): Value[] => Object.keys(((drawn.tables[table] ?? {}).rows ?? {}) as Data).map((row) => rowValue(drawn, table, row));

/** What a field naming a list or a range gives to pick from: the items as values. */
function itemsOf(drawn: Drawn, source: unknown, what: string): Value[] {
  if (typeof source === 'string' && source.startsWith('table.')) {
    const table = source.slice('table.'.length);
    if (!drawn.tables[table]) throw new Error(`${what}: no table ${table}`);
    return rowsOf(drawn, table);
  }
  if (Array.isArray(source)) return source.map((item) => (typeof item === 'string' && drawn.values[item] ? drawn.values[item] : fromData(item)));
  if (typeof source === 'number') return [number(source)];
  if (typeof source !== 'string') throw new Error(`${what}: no list or range`);
  if (looksLikeRange(source)) return rangeValues(parseRange(source)).map((x) => number(x));
  const raw = rawAt(drawn, source);
  if (typeof raw === 'string' && looksLikeRange(raw)) return rangeValues(parseRange(raw)).map((x) => number(x));
  const value = valueAt(drawn, source);
  if (!value) throw new Error(`${what}: no value ${source}`);
  if (value.kind === 'list') return value.items;
  if (value.kind === 'word' && looksLikeRange(value.word)) return rangeValues(parseRange(value.word)).map((x) => number(x));
  return [value];
}

// ---------------------------------------------------------------------------------------------
// Values

/** A value's options: unit, how the unit is shown, symbol, digits. */
function withOptions(value: Value, spec: Data): Value {
  if (value.kind === 'number') {
    let v: NumberValue = value;
    if (typeof spec.digits === 'number') {
      const rounded = significant(v.value, spec.digits);
      v = { ...v, value: rounded, exact: String(rounded), digits: spec.digits };
    }
    if (v.exact === undefined && Number.isFinite(v.value)) v = { ...v, exact: String(v.value) };
    return {
      ...v,
      ...(typeof spec.unit === 'string' ? { unit: spec.unit } : {}),
      ...(typeof spec['unit-tex'] === 'string' ? { unitTex: spec['unit-tex'] } : {}),
      ...(typeof spec.symbol === 'string' ? { symbol: spec.symbol } : {}),
    };
  }
  if (value.kind === 'list')
    return {
      ...value,
      items: value.items.map((item) => withOptions(item, { ...spec, symbol: undefined })),
      ...(typeof spec.unit === 'string' ? { unit: spec.unit } : {}),
      ...(typeof spec.symbol === 'string' ? { symbol: spec.symbol } : {}),
    };
  return value;
}

/** Thrown where a value cannot be drawn from what is drawn above it: every value is drawn again. */
export class Redraw extends Error {}

/** Whether two values are the same: numbers by value, words by word, records by id. */
const same = (a: Value, b: Value) =>
  (a.kind === 'number' && b.kind === 'number' && a.value === b.value) || (a.kind === 'word' && b.kind === 'word' && a.word === b.word) || (a.kind === 'record' && b.kind === 'record' && a.id !== undefined && a.id === b.id);

/** What `except` names: a value, a list of values, or an expression. */
function exceptOf(field: unknown, drawn: Drawn): Value[] {
  const list = Array.isArray(field) ? field : [field];
  return list.flatMap((x) => {
    const value = typeof x === 'string' && valueAt(drawn, x) ? valueAt(drawn, x)! : evaluate(x as string | number, drawn.values);
    return value.kind === 'list' ? value.items : [value];
  });
}

/** How many items `count` asks for: a number, a range (one drawn), an expression. */
function countOf(field: unknown, drawn: Drawn, name: string): number {
  const resolved = chosen(field, drawn);
  if (typeof resolved === 'string' && looksLikeRange(resolved)) return drawn.random.pick(rangeValues(parseRange(resolved)));
  const value = evaluate(resolved as string | number, drawn.values);
  if (value.kind !== 'number') throw new Error(`${name}: count is no number`);
  return value.value;
}

/** One form of value: what it gives, from its spec and what is drawn so far. */
export type ValueForm = (spec: Data, drawn: Drawn, name: string) => Value;

/** The forms of a value by their key (`pick`, `draw`, `is` …); the blocks of later steps add theirs. */
export const VALUE_FORMS: Record<string, ValueForm> = {
  pick: (spec, drawn, name) => {
    const items = itemsOf(drawn, chosen(spec.pick, drawn), name);
    const except = spec.except === undefined ? [] : exceptOf(spec.except, drawn);
    const left = items.filter((item) => !except.some((x) => same(x, item)));
    if (!left.length) throw new Redraw(`${name}: nothing left to pick`);
    return drawn.random.pick(left);
  },
  row: (spec, drawn, name) => {
    const table = String(chosen(spec.row, drawn)).replace(/^table\./, '');
    const key = chosen(spec.id, drawn);
    const id = typeof key === 'string' && !valueAt(drawn, key) && !/\./.test(key) ? key : evaluate(key as string, drawn.values);
    const row = typeof id === 'string' ? id : id.kind === 'word' ? id.word : id.kind === 'record' ? id.id : String(id.kind === 'number' ? id.value : '');
    if (!row) throw new Error(`${name}: no row to look up`);
    return rowValue(drawn, table, row);
  },
  chance: (spec, drawn) => {
    const p = evaluate(chosen(spec.chance, drawn) as string | number, drawn.values);
    return number(p.kind === 'number' && drawn.random.chance(p.value) ? 1 : 0);
  },
  sample: (spec, drawn, name) => {
    const items = itemsOf(drawn, chosen(spec.sample, drawn), name);
    const count = countOf(spec.count, drawn, name);
    if (count > items.length) throw new Error(`${name}: ${count} of ${items.length} items`);
    return { kind: 'list', items: drawn.random.shuffle(items).slice(0, count) };
  },
  shuffle: (spec, drawn, name) => ({ kind: 'list', items: drawn.random.shuffle(itemsOf(drawn, chosen(spec.shuffle, drawn), name)) }),
  first: (spec, drawn, name) => {
    const items = itemsOf(drawn, chosen(spec.first, drawn), name);
    const found = items.find((item, k) => holds(String(spec.where), { ...drawn.values, item, index: number(k + 1) }));
    // Where none does, the values are drawn again.
    if (!found) throw new Redraw(`${name}: no item where ${String(spec.where)}`);
    return found;
  },
  draw: (spec, drawn, name) => drawn.random.pick(itemsOf(drawn, chosen(spec.draw, drawn), name)),
  is: (spec, drawn) => {
    const expression = chosen(spec.is, drawn) as string | number;
    // A value named alone is that value as it is written (11.6, not 58/5); its options are the spec's.
    const named = typeof expression === 'string' ? drawn.values[expression.trim()] : undefined;
    if (named?.kind === 'number') return number(named.value, named.exact !== undefined ? { exact: named.exact } : {});
    return evaluate(expression, drawn.values);
  },
};

/** The items of a list a field names (`each: devices`): an item list, a list value, a list of words. */
export function listItems(drawn: Drawn, source: unknown, what: string): Value[] {
  return itemsOf(drawn, chosen(source, drawn), what);
}

/** `drawn` with the values of one item: `item` (or the name `as` gives) and `index`, from 1. */
export const withItem = (drawn: Drawn, item: Value, index: number, as = 'item'): Drawn => ({ ...drawn, values: { ...drawn.values, [as]: item, index: number(index, { exact: String(index) }) } });

/**
 * The values of item `index` of `count` with its own: a list value as long as the list stands for
 * the item's (`p / u` is $P_k / U$, read as `p_k`); `sum(p)` and `count(p)` still read the list.
 */
export function itemScope(drawn: Drawn, index: number, count: number): { drawn: Drawn; own: (expression: string) => string } {
  const lists = Object.entries(drawn.values).filter(([, v]) => v.kind === 'list' && v.items.length === count && v.items.every((x) => x.kind === 'number'));
  const values = { ...drawn.values };
  for (const [list, value] of lists) {
    if (value.kind !== 'list') continue;
    const one = value.items[index - 1];
    values[`${list}_${index}`] = one.kind === 'number' ? { ...one, symbol: one.symbol ?? (value.symbol ?? list).replace(/#/g, String(index)) } : one;
  }
  const names = new Set(lists.map(([list]) => list));
  const own = (expression: string) =>
    expression.replace(/\b(sum|count)\(\s*[a-z_][a-z0-9_]*\s*\)|(?<![.\w])([a-z_][a-z0-9_]*)(?![\w.(])/g, (whole, fn: string | undefined, name: string | undefined) =>
      fn || !name || !names.has(name) ? whole : `${name}_${index}`,
    );
  return { drawn: { ...drawn, values }, own };
}

/** `#` in an id, a symbol or a frame written as the item's number. */
export const numbered = (text: string, index: number) => text.replace(/#/g, String(index));

/** One value drawn from its spec; with `each:` one per item of a list, a list. */
export function drawValue(spec: unknown, drawn: Drawn, name: string): Value {
  const resolved = chosen(spec, drawn, true);
  // `repeat: n` with a form: one value per index, as `each` over 1 … n.
  const repeated = isMap(resolved) && resolved.repeat !== undefined && Object.keys(resolved).some((key) => key in VALUE_FORMS);
  if (isMap(resolved) && (resolved.each !== undefined || repeated)) {
    const { each, repeat, as, ...one } = resolved;
    const source = repeated ? Array.from({ length: (evaluate(chosen(repeat, drawn) as string | number, drawn.values) as NumberValue).value }, (_, k) => k + 1) : each;
    const list = listItems(drawn, source, name);
    const items = list.map((item, k) => {
      const scope = itemScope(withItem(drawn, item, k + 1, typeof as === 'string' ? as : 'item'), k + 1, list.length);
      const value = drawValue(typeof one.is === 'string' ? { ...one, is: scope.own(one.is) } : one, scope.drawn, name);
      return value.kind === 'number' && typeof one.symbol === 'string' ? { ...value, symbol: numbered(one.symbol, k + 1) } : value;
    });
    return { kind: 'list', items, ...(typeof one.unit === 'string' ? { unit: one.unit } : {}), ...(typeof one.symbol === 'string' ? { symbol: one.symbol } : {}) };
  }
  if (isMap(resolved) && resolved.repeat !== undefined) {
    const n = evaluate(chosen(resolved.repeat, drawn) as string | number, drawn.values);
    if (n.kind !== 'number') throw new Error(`the value ${name}: repeat is no number`);
    return { kind: 'list', items: Array.from({ length: n.value }, (_, k) => ({ kind: 'record', id: String(k + 1), fields: { index: number(k + 1) } })) };
  }
  if (!isMap(resolved)) return withOptions(evaluate(resolved as string | number, drawn.values), {});
  // Its form is its first field naming one: `neighbours: f, row: r` is no table's row.
  const form = Object.keys(resolved).find((key) => key in VALUE_FORMS);
  if (!form) throw new Error(`the value ${name}: no form this app knows (${Object.keys(resolved).join(', ')})`);
  return withOptions(VALUE_FORMS[form](resolved, drawn, name), resolved);
}

/** A scenario's fields with each range drawn: one value of it, all alike. */
function withRangesDrawn(value: Value, random: Random): Value {
  if (value.kind === 'word' && looksLikeRange(value.word)) return number(random.pick(rangeValues(parseRange(value.word))));
  if (value.kind === 'record') return { ...value, fields: Object.fromEntries(Object.entries(value.fields).map(([k, v]) => [k, withRangesDrawn(v, random)])) };
  if (value.kind === 'list') return { ...value, items: value.items.map((item) => withRangesDrawn(item, random)) };
  return value;
}

/** Bound scenario fields as data: a number value as its number. */
const withNumbers = (fields: Record<string, unknown> | undefined): Data =>
  Object.fromEntries(Object.entries(fields ?? {}).map(([k, v]) => [k, v && typeof v === 'object' && (v as Value).kind === 'number' ? (v as NumberValue).value : v]));

/** A value bound by an exam, with the lesson value's unit and symbol where it has none of its own. */
function boundValue(value: Value, spec: unknown, drawn: Drawn): Value {
  const own = chosen(spec, drawn, true);
  if (value.kind !== 'number' || !isMap(own)) return value;
  return { ...value, ...(value.unit === undefined && typeof own.unit === 'string' ? { unit: own.unit } : {}), ...(typeof own.symbol === 'string' ? { symbol: own.symbol } : {}) };
}

/** The values of a lesson in order, a scenario's own in place of the lesson's of the same name, its others first. */
function valueSpecs(lesson: Data, scenario?: Data): [string, unknown][] {
  const own = isMap(lesson.values) ? Object.entries(lesson.values) : [];
  const theirs = scenario && isMap(scenario.values) ? scenario.values : {};
  const names = new Set(own.map(([name]) => name));
  return [...Object.entries(theirs).filter(([name]) => !names.has(name)), ...own.map(([name, spec]): [string, unknown] => [name, name in theirs ? theirs[name] : spec])];
}

/** Fields of a scenario that are no data of it. */
const SCENARIO_KEYS = ['values', 'circuit', 'require', 'nice', 'variants'];

/** A variant's field as a value: a number, a word (also the name of a value), a list. */
const variantField = (x: unknown): Value => fromData(x);

/** The scenario as a value: its id, its fields (ranges as words), flags it leaves out false. */
function scenarioValue(texts: string, id: string, data: Data, flags: string[]): Value {
  const fields: Record<string, Value> = {};
  for (const [key, field] of Object.entries(data)) {
    if (SCENARIO_KEYS.includes(key)) continue;
    // An item list: its items' names are texts of the scenario.
    if (Array.isArray(field) && field.every((item) => isMap(item) && typeof item.id === 'string'))
      fields[key] = { kind: 'list', items: field.map((item) => fromData(item, `${texts}.${key}.${(item as Data).id as string}`)) };
    else fields[key] = fromData(field);
  }
  for (const flag of flags) fields[flag] ??= number(0);
  // `names` makes the scenario's id the word it stands for in expressions too.
  return { kind: 'record', id, fields };
}

/** The scenarios a sheet of `variant` may draw: those whose `variants` include it. */
export function scenariosFor(lesson: Data, variant: string): [string, Data][] {
  return Object.entries(scenariosOf(lesson)).filter(([, data]) => !Array.isArray(data?.variants) || (data.variants as string[]).includes(variant));
}

/** The flags of a lesson's scenarios: fields one of them sets to true or false. */
const flagsOf = (lesson: Data) => [...new Set(Object.values(scenariosOf(lesson)).flatMap((s) => Object.entries(s ?? {}).filter(([, v]) => typeof v === 'boolean').map(([k]) => k)))];

/** A list of what must hold, or a switch of lists, for this sheet. */
const listFor = (field: unknown, drawn: Drawn): unknown[] => {
  const list = chosen(field, drawn);
  return Array.isArray(list) ? list : list === undefined ? [] : [list];
};

/** The names `nice` lists with their digits, the lesson's and the scenario's. */
function niceOf(drawn: Drawn): [string, number][] {
  const entries = [...listFor(drawn.lesson.nice, drawn), ...listFor(drawn.scenario?.data.nice, drawn)];
  return entries.flatMap((entry): [string, number][] => (typeof entry === 'string' ? [[entry, 3]] : isMap(entry) ? Object.entries(entry).map(([k, d]) => [k, Number(d)]) : []));
}

/** Whether a value has at most `digits` significant digits; a list's items each. */
const niceValue = (value: Value | undefined, digits: number): boolean =>
  !value ? true : value.kind === 'number' ? isNice(value.value, digits) : value.kind === 'list' ? value.items.every((item) => niceValue(item, digits)) : true;

/**
 * The scenario for `variant` and the values of a sheet: drawn again until `nice` and `require`
 * hold. Throws a `DrawError` after `MAX_TRIES` draws, or where a value cannot be drawn.
 */
export function drawValues(lesson: Data, id: string, file: string, variant: string, random: Random, tables: Record<string, Data> = {}, bound: Bound = {}, scenarioTexts?: string): Drawn {
  const variants = variantsOf(lesson);
  if (!(variant in variants)) throw new DrawError({ file, variant }, `no variant ${variant}`);
  const scenarios = scenariosFor(lesson, variant);
  if (Object.keys(scenariosOf(lesson)).length && !scenarios.length) throw new DrawError({ file, variant }, 'no scenario is drawn in this variant');
  const [scenarioId, scenarioData] = scenarios.length ? random.pick(scenarios) : [undefined, undefined];
  const scenario = scenarioId !== undefined ? { id: scenarioId, data: { ...(scenarioData ?? {}), ...withNumbers(bound.scenario) } } : undefined;
  const where = { file, variant, ...(scenario ? { scenario: scenario.id } : {}) };

  const fixed: Record<string, Value> = { variant: word(variant) };
  for (const [key, field] of Object.entries(variants[variant] ?? {})) fixed[key] = variantField(field);
  if (scenario) fixed.scenario = scenarioValue(scenarioTexts ?? `${id}.scenario.${scenario.id}`, scenario.id, scenario.data, flagsOf(lesson));
  const lessonTables = isMap(lesson.tables) ? (lesson.tables as Record<string, Data>) : {};
  const allTables = { ...tables, ...lessonTables };

  const specs = valueSpecs(lesson, scenario?.data);
  let failed = '';
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const drawn: Drawn = { lesson, id, file, variant, scenario, values: { ...fixed }, random, tables: allTables, ...(scenarioTexts ? { scenarioTexts } : {}) };
    // A scenario's ranges, as expressions read them (`scenario.strain`), drawn anew with the values.
    if (fixed.scenario) drawn.values.scenario = withRangesDrawn(fixed.scenario, random);
    try {
      for (const [name, spec] of specs) drawn.values[name] = bound.values?.[name] ? boundValue(bound.values[name], spec, drawn) : drawValue(spec, drawn, name);
    } catch (error) {
      if (error instanceof Redraw) {
        failed = error.message;
        continue;
      }
      throw new DrawError(where, error instanceof Error ? error.message : String(error));
    }
    const notNice = niceOf(drawn).filter(([name, digits]) => !bound.values?.[name] && !niceValue(drawn.values[name], digits));
    if (notNice.length) {
      failed = `not nice: ${notNice.map(([name]) => name).join(', ')}`;
      continue;
    }
    const requires = [...listFor(lesson.require, drawn), ...listFor(scenario?.data.require, drawn)];
    let unmet: unknown;
    try {
      unmet = requires.find((condition) => !holds(condition as string, drawn.values));
    } catch (error) {
      throw new DrawError(where, error instanceof Error ? error.message : String(error));
    }
    if (unmet !== undefined) {
      failed = `require ${String(unmet)} not met`;
      continue;
    }
    return drawn;
  }
  throw new DrawError(where, `no draw of ${MAX_TRIES} met what it must (${failed})`);
}
