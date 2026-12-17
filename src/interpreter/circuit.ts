import type { EditorElement } from '@quantus/circuit/model';
import type { Part } from '@sdk/circuit';
import type { CircuitFigure, WorksheetFrame } from '@sdk/model';
import type { Localized } from '@sdk/text';
import type { Data } from '../format/lesson';
import { chosen, type Drawn } from './draw-values';
import { evaluate } from './expression';
import { engineTex } from './format';
import { FIELD_UNITS, framesOf, layOut, PART_KEYS, partEntries, type Entry, type LaidOut } from './layout';
import type { Locales } from './locales';
import { scenarioKey, scopeOf } from './scope';
import { textFor, textOf } from './texts';
import type { NumberValue } from './values';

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

/** A part as Quantus's element, its fields worked out. */
export function partOf(entry: Entry, drawn: Drawn): Part {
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
export function drawCircuit(spec: Data, drawn: Drawn): LaidOut {
  if (Array.isArray(spec.elements)) return drawnCircuit(spec, drawn);
  const laid = layOut(spec, (entry) => partOf(entry, drawn));
  if (!laid) throw new Error(`a circuit this app cannot lay out (${Object.keys(spec).join(', ')})`);
  return laid;
}

const ARTICLES = /^(the|a|an|der|die|das|den|dem|ein|eine|einen) /i;

/**
 * A frame's label: the text at its key, a name as on a label: its `plain` form where it has one,
 * else its first form without its article, the first letter in capitals.
 */
export function labelOf(key: string, drawn: Drawn, locales: Locales): Localized {
  const scope = scopeOf(drawn, locales);
  const resolved = scenarioKey(drawn, key);
  const text = textOf(scope, `${resolved}.plain`) ?? textFor(scope, resolved);
  return Object.fromEntries(Object.entries(text).map(([language, t]) => [language, t.replace(ARTICLES, '').replace(/^\p{L}/u, (c) => c.toUpperCase())])) as Localized;
}

/** The parts no text gives a value for: the variant's `open` and the parts marked `open`. */
function openParts(spec: Data, drawn: Drawn): string[] {
  const variant = drawn.values.open;
  const fromVariant = variant?.kind === 'list' ? variant.items.flatMap((item) => (item.kind === 'word' ? [item.word] : [])) : variant?.kind === 'word' ? [variant.word] : [];
  return [...new Set([...fromVariant, ...partEntries(spec).filter((entry) => entry.open === true).map((entry) => entry.id as string)])];
}

/** The figure of a sheet with a circuit: the circuit, its frames labelled, what is open, the caption. */
export function circuitFigure(drawn: Drawn, locales: Locales): CircuitFigure | undefined {
  const spec = circuitSpec(drawn);
  if (!spec) return undefined;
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
  const frameCards = Object.fromEntries(laid.frames.flatMap((frame) => (frame.spec?.card ? [[frame.id, frame.spec.card]] : [])));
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
