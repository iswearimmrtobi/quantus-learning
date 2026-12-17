import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import { loop, parallel, part, series, type Net, type Part } from '@sdk/circuit';
import type { Data } from '../format/lesson';
import { engineTex } from '../interpreter/format';
import { number } from '../interpreter/values';
import { evaluate } from './evaluate';

/**
 * A circuit block's circuit (spec/book.md § circuit): a named topology laid out by the SDK, or
 * elements drawn in Quantus with their fields bound to params; each part's field the value of its
 * expression at the params, written as Quantus reads it. Frames around a part (`frame:`) or a run
 * of parts (`frames:`), with their labels and the topics they open. The other topologies come
 * with the lessons' (M21.5).
 */

/** The unit of a part's field, for the value written into it. */
const FIELD_UNITS: Record<string, string> = { u: 'V', i: 'A', r: 'Ω', internalResistance: 'Ω', p: 'W', c: 'F', l: 'H', f: 'Hz' };

/** Fields of a part in a topology that are not the element's. */
const PART_KEYS = new Set(['id', 'kind', 'frame', 'label', 'card', 'open', 'flipped']);

/** A frame of a circuit block: where it stands, its label key and the topic its label opens. */
export interface BookFrame {
  id: string;
  parts: string[];
  label?: string;
  card?: string;
  box?: boolean;
  terminals?: [string, string];
}

export interface BookCircuit {
  elements: EditorElement[];
  frames: (Frame & { labelKey?: string; card?: string })[];
}

type Entry = Data;

const isPart = (entry: Entry) => typeof entry.id === 'string' && typeof entry.kind === 'string';

/** The ids of the parts of an entry, nested ones included. */
const idsOf = (entry: Entry): string[] => (isPart(entry) ? [entry.id as string] : (((entry.series ?? entry.parallel) as Entry[]) ?? []).flatMap(idsOf));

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

/**
 * The nets of `entries` in series: a run of them that a frame holds exactly is framed together.
 * `frames` are the frames of the block around several parts, used up as they are placed.
 */
async function seriesOf(entries: Entry[], values: Record<string, number>, frames: BookFrame[]): Promise<Net[]> {
  const nets: Net[] = [];
  for (let k = 0; k < entries.length; k++) {
    const frame = frames.find((f) => f.parts.length > 1 && idsOf(entries[k]).some((id) => f.parts.includes(id)));
    if (frame) {
      let end = k;
      const held = () => entries.slice(k, end + 1).flatMap(idsOf);
      while (end + 1 < entries.length && held().length < frame.parts.length) end++;
      if (held().length === frame.parts.length && held().every((id) => frame.parts.includes(id))) {
        frames.splice(frames.indexOf(frame), 1);
        const inner = await seriesOf(entries.slice(k, end + 1), values, frames);
        nets.push(inner.length === 1 && !inner[0].frame ? { ...inner[0], frame: { id: frame.id, terminals: frame.terminals } } : series(inner, { id: frame.id, terminals: frame.terminals }));
        k = end;
        continue;
      }
    }
    nets.push(await netOf(entries[k], values, frames));
  }
  return nets;
}

async function netOf(entry: Entry, values: Record<string, number>, frames: BookFrame[]): Promise<Net> {
  if (isPart(entry)) return part(await partOf(entry, values), typeof entry.frame === 'string' ? { id: entry.frame } : undefined);
  if (Array.isArray(entry.series)) {
    const nets = await seriesOf(entry.series as Entry[], values, frames);
    return nets.length === 1 ? nets[0] : series(nets);
  }
  return parallel(await Promise.all(((entry.parallel ?? []) as Entry[]).map((branch) => netOf(branch, values, frames))));
}

/** The frames of a topology's parts (`frame:` on a part) and the block's own (`frames:`). */
function framesOf(spec: Data): BookFrame[] {
  const own: BookFrame[] = [];
  const visit = (entry: Entry) => {
    if (isPart(entry)) {
      if (typeof entry.frame === 'string') own.push({ id: entry.frame, parts: [entry.id as string], label: entry.label as string | undefined, card: entry.card as string | undefined });
    } else for (const inner of ((entry.series ?? entry.parallel) as Entry[]) ?? []) visit(inner);
  };
  for (const entry of ((spec.loop ?? spec.parallel) as Entry[]) ?? []) visit(entry);
  return [...own, ...((spec.frames ?? []) as unknown as BookFrame[])];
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
    const entries = (spec.loop ?? spec.parallel) as Entry[] | undefined;
    if (!entries?.length) return null;
    const multi = frames.filter((f) => f.parts.length > 1);
    // A loop's first entry stands on the left, the rest on the right; so do a parallel's branches,
    // the first closing on the others. A frame holding the first part holds the left side.
    const leftFrame = multi.find((f) => f.parts.includes(idsOf(entries[0])[0]));
    let split = 1;
    if (leftFrame) while (split < entries.length && entries.slice(0, split).flatMap(idsOf).length < leftFrame.parts.length) split++;
    const [leftNets, rightNets] = [await seriesOf(entries.slice(0, split), values, multi), spec.loop ? await seriesOf(entries.slice(split), values, multi) : [await netOf({ parallel: entries.slice(split) }, values, multi)]];
    const side = (nets: Net[]) => (nets.length === 1 ? nets[0] : series(nets));
    laid = loop(side(leftNets), side(rightNets));
  }
  const byId = new Map(frames.map((f) => [f.id, f]));
  return {
    elements: laid.elements,
    frames: laid.frames.map((f) => {
      const own = byId.get(f.id);
      return { id: f.id, label: '', members: f.members, terminals: f.terminals, ...(own?.box ? { closed: true } : {}), ...(own?.label ? { labelKey: own.label } : {}), ...(own?.card ? { card: own.card } : {}) };
    }),
  };
}
