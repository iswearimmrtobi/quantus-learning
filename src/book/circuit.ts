import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Part } from '@sdk/circuit';
import type { Data } from '../format/lesson';
import { engineTex } from '../interpreter/format';
import { number } from '../interpreter/values';
import { FIELD_UNITS, framesOf, layOut, PART_KEYS, partEntries, type Entry, type FrameSpec } from '../interpreter/layout';
import { evaluate } from './evaluate';

/**
 * A circuit block's circuit (spec/book.md § circuit): a named topology laid out by the SDK, or
 * elements drawn in Quantus with their fields bound to params; each part's field the value of its
 * expression at the params, written as Quantus reads it. Frames around a part (`frame:`) or a run
 * of parts (`frames:`), with their labels and the topics they open. The other topologies come
 * with the lessons' (M21.5).
 */

export type BookFrame = FrameSpec;

export interface BookCircuit {
  elements: EditorElement[];
  frames: (Frame & { labelKey?: string; card?: string })[];
}

/** A part's element fields, each worked out at the params. */
async function partOf(entry: Entry, values: Record<string, number>): Promise<Part> {
  const fields: Record<string, string> = {};
  for (const [key, expression] of Object.entries(entry)) {
    if (PART_KEYS.has(key)) continue;
    const value = await evaluate(expression as string | number, values);
    if (Number.isFinite(value)) fields[key] = engineTex(number(value, FIELD_UNITS[key] ? { unit: FIELD_UNITS[key] } : {}));
  }
  return { id: entry.id as string, kind: entry.kind as Part['kind'], ...fields, ...(entry.flipped ? { flipped: true } : {}) };
}

/** The circuit of a block at the params' `values`; null for a topology this app does not draw yet. */
export async function bookCircuit(spec: Data, values: Record<string, number>): Promise<BookCircuit | null> {
  const frames = framesOf(spec);
  let laid: { elements: EditorElement[]; frames: { id: string; members: string[]; terminals: Frame['terminals'] }[] };
  if (Array.isArray(spec.elements)) {
    const bind = (spec.bind ?? {}) as Record<string, string>;
    const elements = await Promise.all(
      (spec.elements as unknown as EditorElement[]).map(async (element) => {
        const bound: Record<string, string> = {};
        for (const [target, expression] of Object.entries(bind)) {
          const [id, field] = target.split('.');
          if (id !== element.id) continue;
          const value = await evaluate(expression, values);
          if (Number.isFinite(value)) bound[field] = engineTex(number(value, FIELD_UNITS[field] ? { unit: FIELD_UNITS[field] } : {}));
        }
        return { ...element, ...bound };
      }),
    );
    laid = { elements, frames: frames.map((f) => ({ id: f.id, members: f.parts, terminals: [] })) };
  } else {
    // The parts worked out first, as the engine answers in its own time; then laid out.
    const parts = new Map<string, Part>();
    for (const entry of partEntries(spec)) parts.set(entry.id as string, await partOf(entry, values));
    const out = layOut(spec, (entry) => parts.get(entry.id as string)!);
    if (!out) return null;
    laid = out;
  }
  const byId = new Map(frames.map((f) => [f.id, f]));
  return {
    elements: laid.elements,
    frames: laid.frames.map((f) => {
      const own = byId.get(f.id);
      return { id: f.id, label: '', members: f.members, terminals: f.terminals, ...(own?.box ? { closed: true } : {}), ...(typeof own?.label === 'string' ? { labelKey: own.label } : {}), ...(own?.card ? { card: own.card } : {}) };
    }),
  };
}
