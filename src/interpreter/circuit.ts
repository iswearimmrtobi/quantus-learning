import type { EditorElement } from '@quantus/circuit/model';
import type { Part } from '@sdk/circuit';
import type { CircuitFigure, WorksheetFrame } from '@sdk/model';
import type { Localized } from '@sdk/text';
import type { Data } from '../format/lesson';
import { chosen, type Drawn } from './draw-values';
import { evaluate, holds } from './expression';
import { engineTex } from './format';
import { FIELD_UNITS, framesOf, layOut, normalised, PART_KEYS, partEntries, type Entry, type LaidOut } from './layout';
import { localized, type Locales } from './locales';
import { scopeOf } from './scope';
import { textFor, textOf } from './texts';
import { itemScope, listItems, numbered, valueAt, withItem } from './draw-values';
import { fieldOf, number, type NumberValue, type Value } from './values';

/**
 * A lesson's circuit drawn for a sheet (spec/lesson.md § The circuit): its topology laid out, each
 * part's field the exact value of its expression over the sheet's values, its frames with their
 * labels and the topics they open; the scenario's own circuit in place of the lesson's.
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A field's value as Quantus reads it, exactly where the engine worked it out exactly. */
function fieldValue(expression: unknown, key: string, drawn: Drawn): string | undefined {
  const value = evaluate(chosen(expression, drawn) as string | number, drawn.values);
  if (value.kind !== 'number') throw new Error(`the part's field ${key}: ${String(expression)} is no number`);
  const unit = FIELD_UNITS[key];
  return engineTex({ ...value, ...(unit ? { unit } : {}) } as NumberValue);
}

/** The values an expanded part is worked out with: its item and index. */
const ITEM = Symbol('item');
type Expanded = Entry & { [ITEM]?: Drawn };

/**
 * The circuit's entries with `{ each: list, part }` and `{ repeat: n, part }` written out, one
 * part per item, `#` in its id, frame and label its number, its fields worked out with the item.
 */
export function expanded(written: Data, drawn: Drawn): Data {
  const spec = normalised(withNetworkValues(written, drawn));
  // The ids each template (`R#`) was written out as, for the frames that name it.
  const templates = new Map<string, string[]>();
  const expand = (entry: unknown): Expanded[] => {
    if (!isMap(entry)) return [];
    if (entry.each !== undefined || entry.repeat !== undefined) {
      const items: Value[] =
        entry.each !== undefined
          ? listItems(drawn, entry.each, 'each')
          : Array.from({ length: Number((evaluate(chosen(entry.repeat, drawn) as string | number, drawn.values) as NumberValue).value) }, (_, k) => ({ kind: 'record', id: String(k + 1), fields: { index: number(k + 1) } }) as Value);
      return items.flatMap((item, k) => {
        const part = entry.part as Data;
        // The item's values: a list as long as the items stands for the item's own (`ratedP: p`).
        const scope = itemScope(withItem(drawn, item, k + 1, typeof entry.as === 'string' ? entry.as : 'item'), k + 1, items.length);
        const own = scope.drawn;
        const written: Expanded = Object.fromEntries(
          Object.entries(part).map(([key, value]) => [key, typeof value !== 'string' ? value : ['id', 'frame', 'label'].includes(key) ? numbered(value, k + 1) : ['kind', 'card'].includes(key) ? value : scope.own(value)]),
        );
        written[ITEM] = own;
        if (typeof part.id === 'string') templates.set(part.id, [...(templates.get(part.id) ?? []), written.id as string]);
        // A label naming the item (`label: item`) is its name in the locales.
        const as = typeof entry.as === 'string' ? entry.as : 'item';
        if (typeof part.label === 'string' && part.label.split('.')[0] === as) {
          const named = fieldOf(item, part.label.split('.').slice(1));
          if (named?.kind === 'record' && named.names) written.label = { names: named.names };
        }
        return [written];
      });
    }
    if (Array.isArray(entry.series)) return [{ ...entry, series: (entry.series as unknown[]).flatMap(expand) }];
    if (entry.parallel !== undefined) return [{ ...entry, parallel: (Array.isArray(entry.parallel) ? entry.parallel : [entry.parallel]).flatMap(expand) }];
    return [entry];
  };
  const list = (x: unknown) => (Array.isArray(x) ? x.flatMap(expand) : isMap(x) ? expand(x) : x);
  const out: Data = { ...spec };
  for (const key of ['loop', 'parallel']) if (spec[key] !== undefined) out[key] = list(spec[key]);
  if (Array.isArray(spec.branches)) out.branches = (spec.branches as unknown[]).map(list);
  if (isMap(spec['two-loop'])) out['two-loop'] = Object.fromEntries(Object.entries(spec['two-loop']).map(([k, v]) => [k, list(v)]));
  if (isMap(spec.bridge)) out.bridge = Object.fromEntries(Object.entries(spec.bridge).map(([k, v]) => [k, k === 'arms' && Array.isArray(v) ? v.map(list) : list(v)]));
  // A frame around a template (`parts: [R#]`) holds every part it was written out as.
  if (Array.isArray(spec.frames))
    out.frames = (spec.frames as Data[]).map((frame) => (Array.isArray(frame.parts) ? { ...frame, parts: (frame.parts as string[]).flatMap((id) => templates.get(id) ?? [id]) } : frame));
  return out;
}

/**
 * A network's and a ladder's counts worked out (`count: n`, `rungs: scenario.rungs`), and a
 * network's `values` naming a list value: its items, exactly.
 */
function withNetworkValues(spec: Data, drawn: Drawn): Data {
  const counted = (n: unknown) => (typeof n === 'string' ? (evaluate(n, drawn.values) as NumberValue).value : n);
  if (isMap(spec.ladder)) return { ...spec, ladder: { ...spec.ladder, rungs: counted(spec.ladder.rungs) } };
  if (!isMap(spec.network)) return spec;
  const network: Data = { ...spec.network, count: counted(spec.network.count) };
  const value = typeof network.values === 'string' ? valueAt(drawn, network.values) : undefined;
  if (value?.kind !== 'list') return { ...spec, network };
  const values = value.items.map((item) => (item.kind === 'number' ? (item.exact ?? String(item.value)) : ''));
  return { ...spec, network: { ...network, values } };
}

/** The sheet's values a part is worked out with: its item's where it is one of an item list. */
const valuesFor = (entry: Entry, drawn: Drawn): Drawn => (entry as Expanded)[ITEM] ?? drawn;

/** A part as Quantus's element, its fields worked out. */
export function partOf(entry: Entry, sheet: Drawn): Part {
  const drawn = valuesFor(entry, sheet);
  const fields: Record<string, string> = {};
  for (const [key, expression] of Object.entries(entry)) if (!PART_KEYS.has(key)) fields[key] = fieldValue(expression, key, drawn)!;
  return { id: entry.id as string, kind: entry.kind as Part['kind'], ...fields, ...(entry.flipped ? { flipped: true } : {}) };
}

/** The circuit of the sheet as written: the scenario's own, else the lesson's. */
export const circuitSpec = (drawn: Drawn): Data | undefined => {
  const spec = drawn.scenario && isMap(drawn.scenario.data.circuit) ? drawn.scenario.data.circuit : drawn.lesson.circuit;
  return isMap(spec) ? (chosen(spec, drawn, true) as Data) : undefined;
};

/**
 * A circuit drawn in Quantus (`elements`, as Quantus saves them), each field `bind` names set to its
 * value exactly; its frames around the parts they list.
 */
function drawnCircuit(spec: Data, drawn: Drawn): LaidOut {
  const bind = isMap(spec.bind) ? spec.bind : {};
  const elements = (spec.elements as EditorElement[]).map((element) => {
    const bound: Record<string, string> = {};
    for (const [target, expression] of Object.entries(bind)) {
      const [id, field] = target.split('.');
      if (id === element.id) bound[field] = fieldValue(expression, field, drawn)!;
    }
    return { ...element, ...bound };
  });
  for (const target of Object.keys(bind)) if (!elements.some((e) => e.id === target.split('.')[0])) throw new Error(`bind ${target}: no part ${target.split('.')[0]}`);
  return { elements, frames: framesOf(spec).map((frame) => ({ id: frame.id, members: frame.parts, terminals: [], spec: frame })) };
}

/** The circuit laid out for the sheet: a named topology, or one drawn in Quantus. */
export function drawCircuit(written: Data, drawn: Drawn): LaidOut {
  if (Array.isArray(written.elements)) return drawnCircuit(written, drawn);
  const spec = expanded(written, drawn);
  const laid = layOut(spec, (entry) => partOf(entry, drawn));
  if (!laid) throw new Error(`a circuit this app cannot lay out (${Object.keys(spec).join(', ')})`);
  return laid;
}

const ARTICLES = /^(the|a|an|der|die|das|den|dem|ein|eine|einen) /i;

/**
 * A frame's label: the text at its key, a name as on a label: its `plain` form where it has one,
 * else its first form without its article, the first letter in capitals.
 */
export function labelOf(key: string | { names: string }, drawn: Drawn, locales: Locales): Localized {
  const scope = scopeOf(drawn, locales);
  const text = typeof key !== 'string' ? (localized(locales, `${key.names}.plain`) ?? localized(locales, key.names) ?? { en: '' }) : (textOf(scope, `${key}.plain`) ?? textFor(scope, key));
  return Object.fromEntries(Object.entries(text).map(([language, t]) => [language, t.replace(ARTICLES, '').replace(/^\p{L}/u, (c) => c.toUpperCase())])) as Localized;
}

/** The parts no text gives a value for: the variant's `open` and the parts marked `open`. */
function openParts(spec: Data, drawn: Drawn): string[] {
  const variant = drawn.values.open;
  const fromVariant = variant?.kind === 'list' ? variant.items.flatMap((item) => (item.kind === 'word' ? [item.word] : [])) : variant?.kind === 'word' ? [variant.word] : [];
  // A part's `open`: true, or an expression (`variant == current`) that holds.
  const opened = (entry: Expanded) => entry.open === true || (typeof entry.open === 'string' && holds(entry.open, (entry[ITEM] ?? drawn).values));
  return [...new Set([...fromVariant, ...partEntries(spec).filter(opened).map((entry) => entry.id as string)])];
}

/** The figure of a sheet with a circuit: the circuit, its frames labelled, what is open, the caption. */
export function circuitFigure(drawn: Drawn, locales: Locales): CircuitFigure | undefined {
  const written = circuitSpec(drawn);
  if (!written) return undefined;
  const spec = Array.isArray(written.elements) ? written : expanded(written, drawn);
  const laid = drawCircuit(spec, drawn);
  const scope = scopeOf(drawn, locales);
  const figure = isMap(drawn.lesson.figure) ? drawn.lesson.figure : {};
  const frames: WorksheetFrame[] = laid.frames.map((frame) => ({
    id: frame.id,
    members: frame.members,
    terminals: frame.terminals,
    ...(frame.spec?.box ? { closed: true } : {}),
    label: frame.spec?.label ? labelOf(frame.spec.label, drawn, locales) : { en: '' },
  }));
  // A frame's card may be a switch (B12's network: thevenin or norton, by variant).
  const frameCards = Object.fromEntries(laid.frames.flatMap((frame) => (frame.spec?.card ? [[frame.id, String(chosen(frame.spec.card, drawn))]] : [])));
  const open = openParts(spec, drawn);
  const caption = typeof figure.caption === 'string' ? textFor(scope, figure.caption) : textFor(scope, 'app.caption');
  return {
    kind: 'circuit',
    circuit: laid.elements,
    ...(open.length ? { open } : {}),
    ...(typeof figure['draw-note'] === 'string' ? { drawNote: textFor(scope, figure['draw-note']) } : {}),
    frames,
    ...(Object.keys(frameCards).length ? { frameCards } : {}),
    caption,
  };
}
