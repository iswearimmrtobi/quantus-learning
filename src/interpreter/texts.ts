import { digitsTex, rwx } from './bits';
import { equationTex } from './equations';
import type { Language, Localized } from '@sdk/text';
import english from '../../locales/en.json';
import german from '../../locales/de.json';
import { valueTex, numberTex } from './format';
import { at, plain, textAt, type Locales } from './locales';
import { fieldOf, type ListValue, type NumberValue, type Value } from './values';
import { latex, minimalForm } from '@sdk/logic';
import type { LogicValue } from './logic';

/** A logic function as LaTeX: the expression it was made from, else its minimal DNF. */
const logicTex = (value: LogicValue) => latex(value.expr ?? minimalForm(value.function, 'dnf'), 'logic');

/**
 * The texts of a sheet (spec/texts.md): keys resolved, relative to the lesson or exam, to the
 * pack's shared texts (`common.…`) or the app's (`app.…`); placeholders filled with the sheet's
 * values, written per language; grammar forms, choices by a word or a count, lists.
 */

/** What the texts of a sheet are written from. */
export interface TextScope {
  locales: Locales;
  /** The lesson or exam the keys are relative to. */
  namespace: string;
  /** A value of the sheet by name: values, the variant's and the scenario's fields, `item` and `index`. */
  lookup(name: string): Value | undefined;
  /** Where the drawn scenario's texts are (`ohm.scenario.toaster`). */
  scenario?: string;
}

/** The app's own texts (locales/*.json), by language: `app.…` keys. */
const APP: Record<string, Record<string, string>> = { en: english.texts, de: german.texts };

/** An app text in a language, English where it lacks one. */
export const appText = (key: string, language: string): string | undefined => APP[language]?.[key] ?? APP.en[key];

/** `key` as written in a lesson, made absolute: `{name}` filled with word values, relative keys under the namespace. */
export function resolveKey(scope: TextScope, key: string): string {
  const filled = key.replace(/\{([a-z_][a-z0-9_.]*)\}/g, (_, name: string) => {
    const value = fieldOf(scope.lookup(name.split('.')[0]), name.split('.').slice(1));
    if (value?.kind === 'word') return value.word;
    if (value?.kind === 'record' && value.id) return value.id;
    if (value?.kind === 'number') return String(value.value);
    throw new Error(`the key ${key}: {${name}} is no word value`);
  });
  if (filled.startsWith('common.') || filled.startsWith('app.')) return filled;
  // `scenario.source`: a text of the drawn scenario, wherever its texts are (an exam's part has its own).
  if (filled.startsWith('scenario.') && scope.scenario) return `${scope.scenario}.${filled.slice('scenario.'.length)}`;
  return `${scope.namespace}.${filled}`;
}

/** The text at an absolute key in a language: the app's for `app.…`, else the pack's with its fallback. */
function raw(scope: TextScope, key: string, language: string): unknown {
  return key.startsWith('app.') ? appText(key, language) : textAt(scope.locales, key, language);
}

/** Whether the key (as written) has a text in some language. */
export function hasKey(scope: TextScope, key: string): boolean {
  const absolute = resolveKey(scope, key);
  if (absolute.startsWith('app.')) return appText(absolute, 'en') !== undefined;
  return Object.values(scope.locales.files).some((file) => at(file, absolute) !== undefined);
}

/** The text of `key` (as written) in each language shown, its placeholders filled; undefined where it has none. */
export function textOf(scope: TextScope, key: string, extra: Record<string, Value> = {}): Localized | undefined {
  const absolute = resolveKey(scope, key);
  const inner: TextScope = Object.keys(extra).length ? { ...scope, lookup: (name) => extra[name] ?? scope.lookup(name) } : scope;
  const texts = scope.locales.languages.flatMap((language) => {
    const text = plain(raw(scope, absolute, language));
    return text === undefined ? [] : [[language, render(inner, text, language)] as const];
  });
  return texts.length ? (Object.fromEntries(texts) as Localized) : undefined;
}

/** The text of `key`, which must be there. */
export function textFor(scope: TextScope, key: string, extra?: Record<string, Value>): Localized {
  const text = textOf(scope, key, extra);
  if (!text) throw new Error(`no text ${resolveKey(scope, key)}`);
  return text;
}

/** A list of texts at `key` (`learn`), each in every language shown. */
export function listOf(scope: TextScope, key: string): Localized[] {
  const absolute = resolveKey(scope, key);
  const lists = scope.locales.languages.map((language) => [language, raw(scope, absolute, language)] as const);
  const length = Math.max(0, ...lists.map(([, list]) => (Array.isArray(list) ? list.length : 0)));
  return Array.from({ length }, (_, k) => Object.fromEntries(lists.flatMap(([language, list]) => (Array.isArray(list) && typeof list[k] === 'string' ? [[language, render(scope, list[k], language)]] : []))) as Localized);
}

/** The same text written per language by `write`. */
export const perLanguage = (scope: TextScope, write: (language: Language) => string): Localized =>
  Object.fromEntries(scope.locales.languages.map((language) => [language, write(language)])) as Localized;

// ---------------------------------------------------------------------------------------------
// Placeholders

/** The text with its placeholders filled in `language`: outside math `{…}`, inside `\val{…}`. */
export function render(scope: TextScope, text: string, language: string): string {
  let out = '';
  let math = false;
  let k = 0;
  while (k < text.length) {
    const c = text[k];
    if (c === '\\' && text[k + 1] === '$') {
      out += '\\$';
      k += 2;
    } else if (c === '$') {
      math = !math;
      out += c;
      k++;
    } else if (math) {
      const val = /^\\val\{([a-z_][a-z0-9_.-]*)\}/.exec(text.slice(k));
      if (val) {
        out += valueInMath(scope, val[1], language);
        k += val[0].length;
      } else {
        out += c;
        k++;
      }
    } else if (c === '{' && text[k + 1] === '{') {
      out += '{';
      k += 2;
    } else if (c === '}' && text[k + 1] === '}') {
      out += '}';
      k += 2;
    } else if (c === '{') {
      const end = closing(text, k);
      if (end < 0) {
        out += text.slice(k);
        break;
      }
      out += placeholder(scope, text.slice(k + 1, end), language);
      k = end + 1;
    } else {
      out += c;
      k++;
    }
  }
  return out;
}

/** The index of the `}` that closes the `{` at `open`, placeholders nested in alternatives allowed. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let k = open; k < text.length; k++) {
    if (text[k] === '{') depth++;
    else if (text[k] === '}' && --depth === 0) return k;
  }
  return -1;
}

/** `text` split at `|` outside nested braces. */
function segments(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '{') depth++;
    else if (text[k] === '}') depth--;
    else if (text[k] === '|' && depth === 0) {
      parts.push(text.slice(start, k));
      start = k + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** What a placeholder's name stands for: a value (with its name; `field` where it is a field of it, `broken.r`), or a text of the scenario. */
type Found = { value: Value; name: string; field?: boolean } | { node: unknown } | undefined;

/** The value or scenario text `path` names (`u`, `material.rho`, `device.acc`, `sources.battery.nom`). */
function find(scope: TextScope, path: string[]): Found {
  const [first, ...rest] = path;
  let value = scope.lookup(first);
  if (value) {
    let k = 0;
    for (; k < rest.length; k++) {
      const next = fieldOf(value, [rest[k]]);
      if (!next) break;
      value = next;
    }
    if (k === rest.length) return { value: value!, name: first, ...(rest.length ? { field: true } : {}) };
    // A record named in the locales: what is left is a grammar form of its name.
    if (value!.kind === 'record' && value!.names) return { node: walk(textNode(scope, value!.names), rest.slice(k)) };
    return undefined;
  }
  if (!scope.scenario) return undefined;
  const node = textNode(scope, `${scope.scenario}.${first}`);
  return node === undefined ? undefined : { node: walk(node, rest) };
}

/** The text node at `key` in every language: a map by language, so a form can be taken in each. */
function textNode(scope: TextScope, key: string): unknown {
  return { __byLanguage: Object.fromEntries(Object.keys(scope.locales.files).map((language) => [language, textAt(scope.locales, key, language)])) };
}

/** `node` down `path`: into maps of forms or nested texts; a plain string has every form. */
function walk(node: unknown, path: string[]): unknown {
  if (node && typeof node === 'object' && '__byLanguage' in node)
    return { __byLanguage: Object.fromEntries(Object.entries((node as { __byLanguage: Record<string, unknown> }).__byLanguage).map(([l, n]) => [l, walk(n, path)])) };
  let at = node;
  for (const step of path) {
    if (at && typeof at === 'object' && !Array.isArray(at)) {
      const next = (at as Record<string, unknown>)[step];
      // A form a name lacks: its first form (the build lists it as missing).
      at = next === undefined ? at : next;
    }
    // A plain string has every form.
  }
  return at;
}

/** A text node in `language`, else the fallback's. */
function inLanguage(scope: TextScope, node: unknown, language: string): unknown {
  if (node && typeof node === 'object' && '__byLanguage' in node) {
    const by = (node as { __byLanguage: Record<string, unknown> }).__byLanguage;
    return by[language] ?? by[scope.locales.fallback];
  }
  return node;
}

/** Filters that take an argument after a colon: `list:or`, `group:4`. */
const ARGUMENT_FILTERS = ['list', 'group'];

/** One placeholder `{name.form|filter|…}` written in `language`. */
function placeholder(scope: TextScope, body: string, language: string): string {
  const [reference, ...filters] = segments(body);
  const found = find(scope, reference.split('.'));
  if (!found) return `{${body}}`;
  // Alternatives (`one:Zeile|other:Zeilen`) are the filters with a word before a colon that is no filter.
  const alternatives = filters.filter((f) => /^[a-z0-9_-]+:/.test(f) && !ARGUMENT_FILTERS.includes(f.slice(0, f.indexOf(':'))));
  const plainFilters = filters.filter((f) => !alternatives.includes(f));
  let text: string;
  if (alternatives.length) text = render(scope, choose(found, alternatives, scope, language), language);
  else text = written(scope, found, plainFilters.filter((f) => f !== 'capital'), language);
  if (plainFilters.includes('capital')) text = capitalized(text);
  return text;
}

/** The first letter in capitals, past any opening math. */
const capitalized = (text: string) => text.replace(/^(\s*)(\p{L})/u, (_, space: string, letter: string) => space + letter.toUpperCase());

/** The alternative the value matches: by its word (a gender, a variant) or by its count's plural form. */
function choose(found: NonNullable<Found>, alternatives: string[], scope: TextScope, language: string): string {
  const options = alternatives.map((a) => [a.slice(0, a.indexOf(':')), a.slice(a.indexOf(':') + 1)] as const);
  let key: string | undefined;
  if ('value' in found) {
    const v = found.value;
    if (v.kind === 'number') {
      const exact = options.find(([w]) => w === String(v.value));
      key = exact ? exact[0] : new Intl.PluralRules(language).select(v.value);
    } else if (v.kind === 'word') key = v.word;
    else if (v.kind === 'record') key = v.id; // the scenario, a picked item
    else if (v.kind === 'list') key = new Intl.PluralRules(language).select(v.items.length);
  } else {
    const node = inLanguage(scope, found.node, language);
    key = typeof node === 'string' ? node : undefined;
  }
  return (options.find(([w]) => w === key) ?? options.find(([w]) => w === 'else') ?? options.find(([w]) => w === 'other'))?.[1] ?? '';
}

/** The app's word that joins the last item of a list: `and`, `or`. */
const joiner = (language: string, kind: string) => appText(`app.list.${kind === 'or' ? 'or' : 'and'}`, language) ?? (kind === 'or' ? 'or' : 'and');

/** Items joined per language: "3, 5 and 7". */
export function joined(items: string[], language: string, kind = 'and'): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${joiner(language, kind)} ${items[items.length - 1]}`;
}

/** What a found value or text writes, with its filters, in `language`. */
function written(scope: TextScope, found: NonNullable<Found>, filters: string[], language: string): string {
  // A text of the scenario may have placeholders of its own (its use: `{minutes}` a day for `{price}`).
  if (!('value' in found)) return render(scope, plain(inLanguage(scope, found.node, language)) ?? '', language);
  const { value, name } = found;
  const filter = filters[0];
  // A field has no symbol of the sheet's: its own is written (`{broken.r|symbol}`, $R_{3}$).
  const sym = found.field && value.kind === 'number' && value.symbol ? value.symbol : `\\sym{${name}}`;
  if (filter?.startsWith('list')) {
    const form = filter.split(':')[1];
    const kind = form === 'or' ? 'or' : 'and';
    const items = value.kind === 'list' ? value.items : [value];
    return joined(items.map((item) => one(scope, item, language, form && form !== 'or' ? form : undefined)), language, kind);
  }
  if (value.kind === 'logic' && (filter === 'short' || filter === 'ones')) {
    const rows = value.function.values.flatMap((bit, row) => (bit === '1' ? [row] : []));
    if (filter === 'ones') return joined(rows.map(String), language);
    const cares = value.function.values.flatMap((bit, row) => (bit === '-' ? [row] : []));
    return `$\\Sigma m(${rows.join(', ')})${cares.length ? ` + d(${cares.join(', ')})` : ''}$`;
  }
  if (value.kind === 'digits' && (filter === 'rwx' || filter?.startsWith('group'))) {
    if (filter === 'rwx') return `\`${rwx(value.digits)}\``;
    return `$${digitsTex(value, Number(filter.split(':')[1] ?? 4))}$`;
  }
  if (value.kind === 'record' && value.equation && (filter === 'numbers' || filter === 'symbols')) return one(scope, value, language, filter);
  switch (filter) {
    case 'count':
      return value.kind === 'list' ? String(value.items.length) : '1';
    case 'number':
      return value.kind === 'number' ? `$${numberTex(value.value, language, value.digits)}$` : one(scope, value, language);
    case 'symbol':
      return `$${sym}$`;
    case 'equation':
      return value.kind === 'number' ? `$${sym} = ${valueTex(value, language)}$` : one(scope, value, language);
    case 'equations':
      return equations(value, name, language);
    default:
      return value.kind === 'list' ? joined(value.items.map((item) => one(scope, item, language)), language) : one(scope, value, language);
  }
}

/** One value as a text writes it: a number with its unit as math, a word, a record's name. */
function one(scope: TextScope, value: Value, language: string, form?: string): string {
  switch (value.kind) {
    case 'number':
      if (value.from) return (appText('app.exam.carried', language) ?? '{symbol} ({part})').replace('{symbol}', `$${value.symbol ?? ''}$`).replace('{part}', value.from);
      return `$${valueTex(value, language)}$`;
    case 'word':
      return value.word;
    case 'record': {
      if (value.equation) return `$${equationTex(value.equation, (name) => scope.lookup(name), language, form === 'numbers' ? 'numbers' : 'symbols')}$`;
      if (!value.names) return value.id ?? '';
      const node = inLanguage(scope, walk(textNode(scope, value.names), form ? [form] : []), language);
      return plain(node) ?? value.id ?? '';
    }
    case 'list':
      return joined(value.items.map((item) => one(scope, item, language, form)), language);
    case 'logic':
      return `$${logicTex(value)}$`;
    case 'digits':
      return `$${digitsTex(value)}$`;
  }
}

/** A value inside math (`\val{u}`): its LaTeX without dollars. */
function valueInMath(scope: TextScope, path: string, language: string): string {
  const found = find(scope, path.split('.'));
  if (!found) return `\\val{${path}}`;
  if (!('value' in found)) return `\\text{${plain(inLanguage(scope, found.node, language)) ?? ''}}`;
  const { value } = found;
  if (value.kind === 'number') return valueTex(value, language);
  return one(scope, value, language).replace(/^\$(.*)\$$/, '$1');
}

/** Each value of a list with its symbol, equal values grouped: "$R_1 = R_2 = 47\,\Omega$ and $R_3 = 10\,\Omega$". */
function equations(value: Value, name: string, language: string): string {
  const items = (value.kind === 'list' ? value.items : [value]).filter((v): v is NumberValue => v.kind === 'number');
  const groups: { symbols: string[]; value: NumberValue }[] = [];
  items.forEach((item, k) => {
    const symbol = item.symbol ?? ((value as ListValue).symbol ?? name).replace(/#/g, String(k + 1));
    const same = groups.find((g) => g.value.value === item.value && g.value.unit === item.unit);
    if (same) same.symbols.push(symbol);
    else groups.push({ symbols: [symbol], value: item });
  });
  return joined(
    groups.map((g) => `$${g.symbols.join(' = ')} = ${valueTex(g.value, language)}$`),
    language,
  );
}
