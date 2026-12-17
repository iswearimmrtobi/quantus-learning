import type { EditorElement } from '@quantus/circuit/model';
import type { FrameTerminal } from '@quantus/schematic/frames';
import { loop, parallel, part, series, type Net, type Part } from '@sdk/circuit';
import type { Data } from '../format/lesson';

/**
 * The named topologies of a circuit as data (spec/lesson.md § The circuit), laid out by the SDK:
 * `loop`, `series` and `parallel` nested, a `parallel` at the top closing its branches on each
 * other; frames around a part (`frame:`) or a run of parts (`frames:`). Shared by the lessons'
 * circuits and the book's circuit blocks; each gives the parts' fields its own way.
 */

/** The unit of a part's field, for the value written into it. */
export const FIELD_UNITS: Record<string, string> = { u: 'V', i: 'A', r: 'Ω', internalResistance: 'Ω', p: 'W', c: 'F', l: 'H', f: 'Hz', ratedU: 'V', ratedP: 'W' };

/** Fields of a part in a topology that are not the element's. */
export const PART_KEYS = new Set(['id', 'kind', 'frame', 'label', 'card', 'open', 'flipped']);

/** A frame as written: around one part (`frame:`) or several (`frames:`), its label key and topic. */
export interface FrameSpec {
  id: string;
  parts: string[];
  label?: string;
  card?: string;
  box?: boolean;
  terminals?: [string, string];
}

/** A frame as laid out, with what was written of it. */
export interface LaidOutFrame {
  id: string;
  members: string[];
  terminals: FrameTerminal[];
  spec?: FrameSpec;
}

export interface LaidOut {
  elements: EditorElement[];
  frames: LaidOutFrame[];
}

export type Entry = Data;

const isPart = (entry: Entry) => typeof entry.id === 'string' && typeof entry.kind === 'string';

/** The ids of the parts of an entry, nested ones included. */
export const idsOf = (entry: Entry): string[] => (isPart(entry) ? [entry.id as string] : (((entry.series ?? entry.parallel) as Entry[]) ?? []).flatMap(idsOf));

/** The entries of a topology at the top: a loop's, or a parallel's branches. */
export const topEntries = (spec: Data): Entry[] | undefined => (spec.loop ?? spec.parallel) as Entry[] | undefined;

/** Every part entry of a topology, nested ones included, in order. */
export function partEntries(spec: Data): Entry[] {
  const found: Entry[] = [];
  const visit = (entry: Entry) => {
    if (isPart(entry)) found.push(entry);
    else for (const inner of ((entry.series ?? entry.parallel) as Entry[]) ?? []) visit(inner);
  };
  for (const entry of topEntries(spec) ?? []) visit(entry);
  return found;
}

/** The frames of a topology's parts (`frame:` on a part) and its own (`frames:`). */
export function framesOf(spec: Data): FrameSpec[] {
  const own: FrameSpec[] = partEntries(spec).flatMap((entry) =>
    typeof entry.frame === 'string'
      ? [{ id: entry.frame, parts: [entry.id as string], ...(typeof entry.label === 'string' ? { label: entry.label } : {}), ...(typeof entry.card === 'string' ? { card: entry.card } : {}) }]
      : [],
  );
  return [...own, ...((spec.frames ?? []) as unknown as FrameSpec[])];
}

/** The nets of `entries` in series: a run of them that a frame of several parts holds exactly is framed together. */
function seriesOf(entries: Entry[], partOf: (entry: Entry) => Part, frames: FrameSpec[]): Net[] {
  const nets: Net[] = [];
  for (let k = 0; k < entries.length; k++) {
    const frame = frames.find((f) => f.parts.length > 1 && idsOf(entries[k]).some((id) => f.parts.includes(id)));
    if (frame) {
      let end = k;
      const held = () => entries.slice(k, end + 1).flatMap(idsOf);
      while (end + 1 < entries.length && held().length < frame.parts.length) end++;
      if (held().length === frame.parts.length && held().every((id) => frame.parts.includes(id))) {
        frames.splice(frames.indexOf(frame), 1);
        const inner = seriesOf(entries.slice(k, end + 1), partOf, frames);
        const framed = { id: frame.id, ...(frame.terminals ? { terminals: frame.terminals } : {}) };
        nets.push(inner.length === 1 && !inner[0].frame ? { ...inner[0], frame: framed } : series(inner, framed));
        k = end;
        continue;
      }
    }
    nets.push(netOf(entries[k], partOf, frames));
  }
  return nets;
}

function netOf(entry: Entry, partOf: (entry: Entry) => Part, frames: FrameSpec[]): Net {
  if (isPart(entry)) return part(partOf(entry), typeof entry.frame === 'string' ? { id: entry.frame } : undefined);
  if (Array.isArray(entry.series)) {
    const nets = seriesOf(entry.series as Entry[], partOf, frames);
    return nets.length === 1 ? nets[0] : series(nets);
  }
  return parallel(((entry.parallel ?? []) as Entry[]).map((branch) => netOf(branch, partOf, frames)));
}

/**
 * A topology laid out, each part's element from `partOf`; null for one this app does not lay out.
 * A loop's first entry stands on the left, the rest on the right; so do a parallel's branches, the
 * first closing on the others. A frame holding the first part holds the left side.
 */
export function layOut(spec: Data, partOf: (entry: Entry) => Part): LaidOut | null {
  const entries = topEntries(spec);
  if (!entries?.length) return null;
  const frames = framesOf(spec);
  const multi = frames.filter((f) => f.parts.length > 1);
  const leftFrame = multi.find((f) => f.parts.includes(idsOf(entries[0])[0]));
  let split = 1;
  if (leftFrame) while (split < entries.length && entries.slice(0, split).flatMap(idsOf).length < leftFrame.parts.length) split++;
  const leftNets = seriesOf(entries.slice(0, split), partOf, multi);
  const rightNets = spec.loop ? seriesOf(entries.slice(split), partOf, multi) : [netOf({ parallel: entries.slice(split) }, partOf, multi)];
  const side = (nets: Net[]) => (nets.length === 1 ? nets[0] : series(nets));
  const laid = loop(side(leftNets), side(rightNets));
  const byId = new Map(frames.map((f) => [f.id, f]));
  return { elements: laid.elements, frames: laid.frames.map((f) => ({ id: f.id, members: f.members, terminals: f.terminals, ...(byId.has(f.id) ? { spec: byId.get(f.id) } : {}) })) };
}
