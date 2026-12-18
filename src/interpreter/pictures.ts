import { terminals, type EditorElement } from '@quantus/circuit/model';
import { bridged } from '@sdk/circuit';
import type { Data } from '../format/lesson';
import { circuitSpec, drawCircuit, expanded } from './circuit';
import { chosen, valueAt, type Drawn, type ValueForm } from './draw-values';
import { evaluate } from './expression';
import { normalised, type Entry } from './layout';
import { without as broken } from './workings';
import { number, word, type Value } from './values';

/**
 * Circuits for pictures (spec/lesson.md § Circuits for pictures): the lesson's circuit changed for
 * an option's small picture: a wire cut, a part bridged, a wire across a part, swapped for another
 * kind, the parts side by side, a part left out. And the delta of a bridge (B23).
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);
const listOf = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : x === undefined ? [] : [String(x)]);

/** The topology without the parts named, at any depth; a series or parallel left empty goes too. */
function without(spec: Data, ids: string[]): Data {
  const keep = (entry: unknown): unknown[] => {
    if (!isMap(entry)) return [entry];
    if (typeof entry.id === 'string' && typeof entry.kind === 'string') return ids.includes(entry.id) ? [] : [entry];
    for (const key of ['series', 'parallel']) {
      if (Array.isArray(entry[key])) {
        const inner = (entry[key] as unknown[]).flatMap(keep);
        return inner.length ? [{ ...entry, [key]: inner }] : [];
      }
    }
    return [entry];
  };
  const out: Data = { ...spec };
  for (const key of ['loop', 'parallel', 'branches']) if (Array.isArray(spec[key])) out[key] = (spec[key] as unknown[]).flatMap((x) => (key === 'branches' && Array.isArray(x) ? [x.flatMap(keep)] : keep(x)));
  if (isMap(spec['two-loop'])) out['two-loop'] = Object.fromEntries(Object.entries(spec['two-loop']).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).flatMap(keep)]));
  if (isMap(spec.bridge)) {
    const b = spec.bridge;
    const middle = b.middle === undefined ? [] : (Array.isArray(b.middle) ? b.middle : [b.middle]).flatMap(keep);
    const { middle: _middle, ...rest } = b;
    out.bridge = middle.length ? { ...rest, middle } : rest;
  }
  return out;
}

/** The topology with a wire across each part named: the part in parallel with a stand-in, bridged once drawn. */
function shortedAcross(spec: Data, ids: string[]): Data {
  const across = (entry: unknown): unknown => {
    if (!isMap(entry)) return entry;
    if (typeof entry.id === 'string' && typeof entry.kind === 'string') return ids.includes(entry.id) ? { parallel: [entry, { id: shortOf(entry.id), kind: 'resistor' }] } : entry;
    for (const key of ['series', 'parallel']) if (Array.isArray(entry[key])) return { ...entry, [key]: (entry[key] as unknown[]).map(across) };
    return entry;
  };
  const out: Data = { ...spec };
  for (const key of ['loop', 'parallel']) if (Array.isArray(spec[key])) out[key] = (spec[key] as unknown[]).map(across);
  return out;
}

/** The id of the wire across a part. */
const shortOf = (id: string) => `${id}_short`;

/** The parts of a loop (or a parallel) side by side: one parallel, the first closing on the rest. */
function sideBySide(spec: Data): Data {
  const entries = (spec.loop ?? spec.parallel) as Entry[] | undefined;
  if (!entries) throw new Error('arrange: only a loop or a parallel is rearranged');
  const parts = entries.flatMap(function flat(entry: Entry): Entry[] {
    return Array.isArray(entry.series) ? (entry.series as Entry[]).flatMap(flat) : Array.isArray(entry.parallel) ? (entry.parallel as Entry[]).flatMap(flat) : [entry];
  });
  return { ...spec, loop: undefined, parallel: parts };
}

const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;

/** The pins of a part. */
const pinsOf = (element: EditorElement) => Object.values(terminals(element)).filter((p): p is { x: number; y: number } => !!p).map(key);

/** The elements with the wire between two parts cut: the first wire on the way from the one to the other. */
function cut(elements: EditorElement[], [from, to]: [string, string]): EditorElement[] {
  const a = elements.find((e) => e.id === from);
  const b = elements.find((e) => e.id === to);
  if (!a || !b) throw new Error(`open: no part ${!a ? from : to}`);
  const wires = elements.filter((e) => e.kind === 'wire');
  const goal = new Set(pinsOf(b));
  // Breadth first from the first part's pins along wires only.
  const seen = new Set(pinsOf(a));
  const queue: { at: string; first?: EditorElement }[] = pinsOf(a).map((at) => ({ at }));
  while (queue.length) {
    const { at, first } = queue.shift()!;
    if (goal.has(at) && first) return elements.filter((e) => e !== first);
    for (const wire of wires) {
      const ends = [key({ x: wire.x, y: wire.y }), key({ x: wire.x2!, y: wire.y2! })];
      const k = ends.indexOf(at);
      if (k < 0 || seen.has(ends[1 - k])) continue;
      seen.add(ends[1 - k]);
      queue.push({ at: ends[1 - k], first: first ?? wire });
    }
  }
  throw new Error(`open: no wire between ${from} and ${to}`);
}

/** The picture a name gives: `circuit` the lesson's own, else one of its `pictures`. */
export function pictureOf(name: string, drawn: Drawn): EditorElement[] {
  const written = circuitSpec(drawn);
  if (!written) throw new Error(`picture ${name}: the lesson has no circuit`);
  if (name === 'circuit') return drawCircuit(written, drawn).elements;
  const pictures = isMap(drawn.lesson.pictures) ? drawn.lesson.pictures : {};
  const how = chosen(pictures[name], drawn, true);
  if (!isMap(how)) throw new Error(`no picture ${name}`);
  // A circuit of its own in place of the lesson's (B8's divider into the input it feeds).
  let spec = normalised(isMap(how.circuit) ? how.circuit : written);
  if (how.remove !== undefined) spec = without(spec, listOf(how.remove));
  if (how.arrange === 'parallel') spec = sideBySide(spec);
  const shorts = listOf(how.short);
  if (shorts.length) spec = shortedAcross(spec, shorts);
  let elements = drawCircuit(spec, drawn).elements;
  if (how.open !== undefined) elements = cut(elements, listOf(how.open) as [string, string]);
  const bridgedIds = [...listOf(how.bridge), ...shorts.map(shortOf)];
  const swaps = isMap(how.swap) ? (how.swap as Record<string, string>) : {};
  return elements.map((element) => {
    if (bridgedIds.includes(element.id) || swaps[element.id] === 'wire') return { ...element, ...bridged(element) } as EditorElement;
    if (swaps[element.id]) return { ...element, kind: swaps[element.id] as EditorElement['kind'] };
    return element;
  });
}

/** The arms of a bridge: top left, bottom left, top right, bottom right; the top node A, the bottom B, the middle ones C and D. */
const SIDES = {
  top: { members: [0, 2], corners: ['A', 'C', 'D'], kept: [1, 3] },
  bottom: { members: [1, 3], corners: ['B', 'C', 'D'], kept: [0, 2] },
} as const;

/** A part of a bridge as a value: its id, its resistance worked out. */
function partValue(entry: Data, drawn: Drawn): Value {
  const r = entry.r === undefined ? undefined : evaluate(entry.r as string | number, drawn.values);
  return { kind: 'record', id: String(entry.id), fields: { id: word(String(entry.id)), ...(r && r.kind === 'number' ? { r: { ...r, unit: 'Ω' } } : {}) } };
}

/** The network of a loop, the source first: the rest in series, as the source sees it. */
function networkOfLoop(drawn: Drawn, form: string): Entry {
  const written = circuitSpec(drawn);
  const entries = written ? (expanded(written, drawn).loop as Entry[] | undefined) : undefined;
  if (!entries || entries.length < 2) throw new Error(`${form}: the circuit is no loop of a source and a network`);
  const rest = entries.slice(1);
  return rest.length === 1 ? rest[0] : { series: rest };
}

const isPartEntry = (entry: Entry) => typeof entry.id === 'string' && typeof entry.kind === 'string';
const branchesOf = (entry: Entry) => (Array.isArray(entry.series) ? entry.series : Array.isArray(entry.parallel) ? entry.parallel : []) as Entry[];

/** A network's resistance, its parts' values worked out. */
function resistanceOf(entry: Entry, drawn: Drawn): number {
  if (isPartEntry(entry)) {
    const r = evaluate(entry.r as string | number, drawn.values);
    if (r.kind !== 'number') throw new Error(`resistance-of: ${String(entry.id)} has no resistance`);
    return r.value;
  }
  const inner = branchesOf(entry).map((e) => resistanceOf(e, drawn));
  return Array.isArray(entry.series) ? inner.reduce((a, b) => a + b, 0) : 1 / inner.reduce((a, b) => a + 1 / b, 0);
}

/** A part in a parallel group whose break leaves the network joined: the first of the last branch of the first group in parallel. */
function inParallel(entry: Entry): Entry | undefined {
  if (isPartEntry(entry)) return undefined;
  if (Array.isArray(entry.parallel)) {
    let last = (entry.parallel as Entry[]).at(-1)!;
    while (!isPartEntry(last)) last = branchesOf(last)[0];
    return last;
  }
  for (const inner of branchesOf(entry)) {
    const found = inParallel(inner);
    if (found) return found;
  }
  return undefined;
}

export const PICTURE_FORMS: Record<string, ValueForm> = {
  /** The delta of a bridge on a side: its three members, its corners, the arms kept. */
  'delta-of': (spec, drawn) => {
    const circuit = circuitSpec(drawn);
    const b = circuit && isMap(circuit.bridge) ? circuit.bridge : undefined;
    if (!b || !Array.isArray(b.arms) || b.middle === undefined) throw new Error('delta-of: the circuit is no bridge with a middle');
    const written = String(chosen(spec.side, drawn) ?? 'top');
    const named = valueAt(drawn, written);
    const side = (named?.kind === 'word' ? named.word : written) as keyof typeof SIDES;
    const picked = SIDES[side];
    if (!picked) throw new Error(`delta-of: no side ${side}`);
    const one = (x: unknown) => (Array.isArray(x) ? x[0] : x) as Data;
    const arms = (b.arms as unknown[]).map(one);
    const middle = one(b.middle);
    return {
      kind: 'record',
      fields: {
        side: word(side),
        members: { kind: 'list', items: [...picked.members.map((k) => partValue(arms[k], drawn)), partValue(middle, drawn)] },
        corners: { kind: 'list', items: picked.corners.map(word) },
        kept: { kind: 'list', items: picked.kept.map((k) => partValue(arms[k], drawn)) },
        count: number(3),
      },
    };
  },

  /** The resistance the source of a loop sees: its network's, worked out; `without` a part (a value naming it), as it is then. */
  'resistance-of': (spec, drawn) => {
    const named = spec.without === undefined ? undefined : valueAt(drawn, String(spec.without));
    const removed = named?.kind === 'record' && named.id ? [named.id] : named?.kind === 'word' ? [named.word] : typeof spec.without === 'string' ? [spec.without] : [];
    const network = broken(networkOfLoop(drawn, 'resistance-of'), removed);
    if (!network) throw new Error('resistance-of: without it the network is open');
    return { ...number(resistanceOf(network, drawn)), unit: 'Ω' };
  },

  /** A part whose break leaves the loop's network joined, as a part: its id, its resistance; none where nothing is in parallel. */
  'parallel-part': (_spec, drawn) => {
    const found = inParallel(networkOfLoop(drawn, 'parallel-part'));
    if (!found) return { kind: 'word', word: '' };
    const value = partValue(found, drawn) as Extract<Value, { kind: 'record' }>;
    const id = String(found.id);
    const r = value.fields.r;
    return { ...value, fields: { ...value.fields, ...(r && r.kind === 'number' ? { r: { ...r, symbol: id.length > 1 ? `R_{${id.slice(1)}}` : 'R' } } : {}) } };
  },
};
