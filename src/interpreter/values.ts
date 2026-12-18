import type { LogicValue } from './logic';
import type { DigitsValue } from './bits';

/**
 * The values of a sheet as the interpreter holds them while it draws (spec/lesson.md § Values):
 * numbers with their unit and symbol, words, lists and records (a table's row, an item of an item
 * list). Expressions read them as JSON (`toJson`), the engine's form.
 */

/** A number in the unit it is written in, exact where the engine worked it out exactly. */
export interface NumberValue {
  kind: 'number';
  value: number;
  /** The exact value as the engine passes it back (`8/7`); none for a value rounded on purpose. */
  exact?: string;
  /** Its unit as Quantus reads it (`V`, `mA`, `kWh`, `€`); none for a plain number. */
  unit?: string;
  /** How the unit is shown, LaTeX, where the app's own way does not fit. */
  unitTex?: string;
  /** Its symbol, LaTeX (`U`, `R_i`); in a list, `#` stands for the item's number. */
  symbol?: string;
  /** Significant digits it was rounded to, and is shown with. */
  digits?: number;
  /** In an exam: the letter of the earlier part it is carried from; a text names it so, without its number. */
  from?: string;
  /** What else a text reads of it (a cost's `.sum`). */
  fields?: Record<string, Value>;
}

/** A word: a variant, a scenario's id, a picked word. */
export interface WordValue {
  kind: 'word';
  word: string;
}

/** A list: an item list, the values of one per item, a list of numbers or words. */
export interface ListValue {
  kind: 'list';
  items: Value[];
  /** For a value made one per item: its unit and symbol (`P_#`), as each item's has. */
  unit?: string;
  symbol?: string;
}

/**
 * A map of fields: a table's row or an item of an item list. Its name (for texts) is the text at
 * `names` in the locales, with its grammar forms.
 */
export interface RecordValue {
  kind: 'record';
  id?: string;
  fields: Record<string, Value>;
  names?: string;
  /** An equation template (M1): its sides and unknown; texts write it in symbols or in numbers. */
  equation?: { left: string; right: string; unknown: string };
}

export type Value = NumberValue | WordValue | ListValue | RecordValue | LogicValue | DigitsValue;

export const number = (value: number, more: Omit<NumberValue, 'kind' | 'value'> = {}): NumberValue => ({ kind: 'number', value, ...more });
export const word = (w: string): WordValue => ({ kind: 'word', word: w });

/** A value as the engine's expressions read it: a number (exactly where known), a word, a map, a list. */
export function toJson(value: Value): unknown {
  switch (value.kind) {
    case 'number':
      return value.exact ?? value.value;
    case 'word':
      return value.word;
    case 'list':
      return value.items.map(toJson);
    case 'record':
      return { ...(value.id !== undefined ? { id: value.id } : {}), ...Object.fromEntries(Object.entries(value.fields).map(([k, v]) => [k, toJson(v)])) };
    case 'logic':
      // A function as its rows that are 1.
      return value.function.values.flatMap((bit, row) => (bit === '1' ? [row] : []));
    case 'digits':
      // Digits as the number they stand for.
      return value.value;
  }
}

/** Plain data of a scenario or a table (YAML) as values: numbers, words, flags as 1 and 0, lists, maps. */
export function fromData(data: unknown, names?: string): Value {
  if (typeof data === 'number') return number(data);
  if (typeof data === 'boolean') return number(data ? 1 : 0);
  if (typeof data === 'string') return word(data);
  if (Array.isArray(data)) return { kind: 'list', items: data.map((item) => fromData(item, names && item && typeof item === 'object' && 'id' in item ? `${names}.${(item as { id: string }).id}` : undefined)) };
  if (data && typeof data === 'object') {
    const { id, ...fields } = data as Record<string, unknown>;
    return {
      kind: 'record',
      ...(typeof id === 'string' ? { id } : {}),
      fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromData(v)])),
      ...(names ? { names } : {}),
    };
  }
  return word(String(data));
}

/** The field `path` of `value` (`material.rho`, an item's `p`); a list's field is the list of its items' fields. */
export function fieldOf(value: Value | undefined, path: string[]): Value | undefined {
  let at = value;
  for (const step of path) {
    if (!at) return undefined;
    if (at.kind === 'record' || at.kind === 'digits' || at.kind === 'logic' || at.kind === 'number') at = at.fields?.[step];
    else if (at.kind === 'list') {
      const items = at.items.map((item) => fieldOf(item, [step]));
      if (items.some((item) => !item)) return undefined;
      at = { kind: 'list', items: items as Value[] };
    } else return undefined;
  }
  return at;
}
