import { terminals, type EditorElement } from '@quantus/circuit/model';
import { frameAround, type FrameTerminal } from '@quantus/schematic/frames';
import { bridge, FRAME_KIT, ladder, loop, parallel, part, series, type Net, type Part } from '@sdk/circuit';
import { Random } from '@sdk/random';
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
export const PART_KEYS = new Set(['id', 'kind', 'frame', 'label', 'card', 'open', 'flipped', 'box', 'terminals']);

/** A frame as written: around one part (`frame:`) or several (`frames:`), its label key and topic. */
export interface FrameSpec {
  id: string;
  parts: string[];
  /** A key, or the name of an item of an item list (`label: item`). */
  label?: string | { names: string };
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

/** A field of a topology that is one part or a list of parts in series, as a list. */
const listOf = (x: unknown): Entry[] => (Array.isArray(x) ? (x as Entry[]) : x && typeof x === 'object' ? [x as Entry] : []);

const isMapData = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A field holding one part, as that part; a number or an expression as a resistor `id` of that value. */
function partField(x: unknown, id: string, more: Data = {}): Entry | undefined {
  if (x === undefined || x === null) return undefined;
  if (isMapData(x)) return { id, kind: 'resistor', ...x, ...more };
  return { id, kind: 'resistor', r: x as string | number, ...more };
}

/** Sheet-wide: a seeded draw for a random network, so that the same values give the same shape wherever it is laid out. */
function networkOf(n: Data): Entry {
  const count = Number(n.count);
  const values = (Array.isArray(n.values) ? n.values : [n.values]) as (string | number)[];
  const random = new Random(`network:${count}:${values.join(',')}`);
  const parts: Entry[] = Array.from({ length: count }, (_, k) => ({ id: `R${k + 1}`, kind: 'resistor', r: values.length === count ? values[k] : random.pick(values) }));
  // Groups in series of groups in parallel, at most three deep; at the top one group at least in parallel.
  const mixed = (list: Entry[], across: boolean, depth: number): Entry => {
    if (list.length === 1) return list[0];
    if (depth >= 2) return across ? { series: list } : { parallel: list };
    const most = depth === 0 ? list.length - 1 : list.length;
    const groups = Math.max(2, Math.min(most, random.int(2, 3)));
    const cuts = random.shuffle(Array.from({ length: list.length - 1 }, (_, k) => k + 1)).slice(0, groups - 1).sort((a, b) => a - b);
    const bounds = [0, ...cuts, list.length];
    const nets = bounds.slice(1).map((end, k) => mixed(list.slice(bounds[k], end), !across, depth + 1));
    return across ? { series: nets } : { parallel: nets };
  };
  return count === 1 ? parts[0] : mixed(parts, true, 0);
}

/**
 * The topologies that are others written shorter (spec/lesson.md § Circuit blocks), written out:
 * `divider`, `line`, `ladder` (R–2R) and `network` as a loop; `thevenin` as branches side by side.
 * Laid out, framed and read as those; the same spec gives the same circuit each time.
 */
export function normalised(spec: Data): Data {
  if (isMapData(spec.divider)) {
    const d = spec.divider;
    const bottom = listOf(d.bottom);
    const lower = d.load ? [{ parallel: [{ series: bottom }, { series: listOf(d.load) }] }] : bottom;
    return { ...spec, divider: undefined, loop: [...listOf(d.source), ...lower, ...listOf(d.top)] };
  }
  if (isMapData(spec.line)) {
    const l = spec.line;
    const [source, ...rest] = listOf(l.source);
    const core = (l.core ?? {}) as Data;
    // The cores' frames, labelled by the keys `out` and `back` where written.
    const out = partField(core, 'L1', { frame: 'out', ...(typeof l.out === 'string' ? { label: l.out } : {}) })!;
    const back = partField(core, 'L2', { frame: 'back', ...(typeof l.back === 'string' ? { label: l.back } : {}) })!;
    const inner = partField(l.inner, 'Ri');
    const sourceFrame = typeof source.frame === 'string' ? source.frame : 'source';
    const { frame: _frame, label, card, ...bare } = source;
    const frames: FrameSpec[] = inner ? [{ id: sourceFrame, parts: [String(source.id), 'Ri'], ...(label !== undefined ? { label: label as FrameSpec['label'] } : {}), ...(typeof card === 'string' ? { card } : {}) }] : [];
    const first = inner ? bare : source;
    // The right side runs from the bottom up: the back core, the load, the out core.
    return { ...spec, line: undefined, loop: [first, ...(inner ? [inner] : []), ...rest, back, ...listOf(l.load), out], frames: [...frames, ...((spec.frames ?? []) as FrameSpec[])] };
  }
  if (isMapData(spec.ladder)) {
    const l = spec.ladder;
    const rungs = Number(l.rungs);
    const r = l.r as string | number;
    const twice = typeof r === 'number' ? 2 * r : `2 * (${r})`;
    // From the far end: the last rung beside the termination, then each node a rung beside R and the rest.
    let rest: Entry = { parallel: [{ id: `Rp${rungs}`, kind: 'resistor', r: twice }, { id: 'Rt', kind: 'resistor', r: twice }] };
    for (let k = rungs - 1; k >= 1; k--) rest = { parallel: [{ id: `Rp${k}`, kind: 'resistor', r: twice }, { series: [{ id: `Rs${k}`, kind: 'resistor', r }, rest] }] };
    return { ...spec, ladder: undefined, loop: [...listOf(l.source), rest] };
  }
  if (isMapData(spec.network)) {
    const n = spec.network;
    return { ...spec, network: undefined, loop: [...listOf(n.source), networkOf(n)] };
  }
  if (isMapData(spec.thevenin)) {
    const t = spec.thevenin;
    const sources = listOf(t.sources);
    const above = (Array.isArray(t.above) ? t.above : listOf(t.above)) as unknown[];
    // Above a source one part, or a list of them in series from the top (B12's amplifier: R_a, R_1).
    const branches = sources.map((source, k) => [...listOf(above[k]), source]);
    const [first, ...others] = branches;
    // The load between A and B: in a frame of its own, A at the top, unless it has one.
    const load = listOf(t.load).map((entry, _, all) => (all.length === 1 && isPart(entry) && entry.frame === undefined ? { ...entry, frame: 'load', terminals: ['A', 'B'] } : entry));
    return { ...spec, thevenin: undefined, branches: [first, ...(t.middle ? [listOf(t.middle)] : []), ...others, load] };
  }
  return spec;
}

/** Every entry a topology holds at its top, whatever its shape. */
function allEntries(spec: Data): Entry[] {
  if (Array.isArray(spec.branches)) return (spec.branches as unknown[]).flatMap(listOf);
  if (spec['two-loop']) {
    const t = spec['two-loop'] as Data;
    return [...listOf(t.left), ...listOf(t.middle), ...listOf(t.right)];
  }
  if (spec.bridge) {
    const b = spec.bridge as Data;
    return [...listOf(b.source), ...((b.arms ?? []) as unknown[]).flatMap(listOf), ...listOf(b.middle)];
  }
  return topEntries(spec) ?? [];
}

/** Every part entry of a topology, nested ones included, in order. */
export function partEntries(written: Data): Entry[] {
  const spec = normalised(written);
  const found: Entry[] = [];
  const visit = (entry: Entry) => {
    if (isPart(entry)) found.push(entry);
    else for (const inner of listOf(entry.series ?? entry.parallel)) visit(inner);
  };
  for (const entry of allEntries(spec)) visit(entry);
  return found;
}

/** The frames of a topology's parts (`frame:` on a part) and its own (`frames:`). */
export function framesOf(written: Data): FrameSpec[] {
  const spec = normalised(written);
  const own: FrameSpec[] = partEntries(spec).flatMap((entry) =>
    typeof entry.frame === 'string'
      ? [
          {
            id: entry.frame,
            parts: [entry.id as string],
            ...(entry.label !== undefined ? { label: entry.label as FrameSpec['label'] } : {}),
            ...(typeof entry.card === 'string' ? { card: entry.card } : {}),
            ...(entry.box === true ? { box: true } : {}),
            ...(Array.isArray(entry.terminals) ? { terminals: entry.terminals as [string, string] } : {}),
          },
        ]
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
  if (isPart(entry)) {
    // Its frame: `frame:` on it, or one of `frames:` around it alone.
    const alone = frames.find((f) => f.parts.length === 1 && f.parts[0] === entry.id);
    const frame = typeof entry.frame === 'string' ? { id: entry.frame, terminals: entry.terminals } : alone ? { id: alone.id, terminals: alone.terminals } : undefined;
    return part(partOf(entry), frame ? { id: frame.id, ...(Array.isArray(frame.terminals) ? { terminals: frame.terminals as [string, string] } : {}) } : undefined);
  }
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
export function layOut(written: Data, partOf: (entry: Entry) => Part): LaidOut | null {
  const spec = normalised(written);
  const shaped = shapes(spec, partOf);
  // Branches side by side too: a frame of several parts no branch holds goes around them as laid (B12's network).
  if (shaped) return withSpecs(aroundTheRest(shaped, framesOf(spec).filter((f) => f.parts.length > 1)), framesOf(spec));
  const entries = topEntries(spec);
  if (!entries?.length) return null;
  const frames = framesOf(spec);
  const multi = frames.filter((f) => f.parts.length > 1);
  const leftFrame = multi.find((f) => f.parts.includes(idsOf(entries[0])[0]));
  let split = 1;
  if (leftFrame) while (split < entries.length && entries.slice(0, split).flatMap(idsOf).length < leftFrame.parts.length) split++;
  // The runs place every frame: those of several parts, and those around one part alone.
  const placed = [...frames];
  const leftNets = seriesOf(entries.slice(0, split), partOf, placed);
  const rightNets = spec.loop ? seriesOf(entries.slice(split), partOf, placed) : [netOf({ parallel: entries.slice(split) }, partOf, placed)];
  const side = (nets: Net[]) => (nets.length === 1 ? nets[0] : series(nets));
  return withSpecs(aroundTheRest(loop(side(leftNets), side(rightNets)), multi), frames);
}

type Laid = { elements: EditorElement[]; frames: { id: string; members: string[]; terminals: FrameTerminal[] }[] };

/**
 * The frames of several parts no run of the circuit holds (B8's loaded divider: R1 and R2 with the
 * load branching off between them): around the parts as laid, with every element whose ends lie
 * within their span, the wires between them; its terminals wherever the rest meets it.
 */
function aroundTheRest(laid: Laid, left: FrameSpec[]): Laid {
  const frames = [...laid.frames];
  for (const spec of left) {
    if (frames.some((f) => f.id === spec.id)) continue;
    const parts = laid.elements.filter((e) => spec.parts.includes(e.id));
    if (parts.length !== spec.parts.length) continue;
    const ends = (e: EditorElement) => Object.values(terminals(e)).filter((p): p is { x: number; y: number } => !!p);
    const points = parts.flatMap(ends);
    const [x0, x1, y0, y1] = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
    const members = laid.elements.filter((e) => ends(e).every((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1)).map((e) => e.id);
    const around = frameAround(laid.elements, members, FRAME_KIT, '', []);
    frames.push({ id: spec.id, members: around.members, terminals: around.terminals });
  }
  return { ...laid, frames };
}

/** The frames laid out, each with what was written of it. */
function withSpecs(laid: { elements: EditorElement[]; frames: { id: string; members: string[]; terminals: FrameTerminal[] }[] }, frames: FrameSpec[]): LaidOut {
  const byId = new Map(frames.map((f) => [f.id, f]));
  return { elements: laid.elements, frames: laid.frames.map((f) => ({ id: f.id, members: f.members, terminals: f.terminals, ...(byId.has(f.id) ? { spec: byId.get(f.id) } : {}) })) };
}

/** A run of parts in series as one net, its frames placed. */
function runOf(entries: Entry[], partOf: (entry: Entry) => Part, frames: FrameSpec[]): Net {
  const nets = seriesOf(entries, partOf, frames);
  return nets.length === 1 ? nets[0] : series(nets);
}

/**
 * The topologies besides a loop: `two-loop` (three branches side by side, each a list of parts,
 * on the rails of Kirchhoff's rules) and `bridge` (a source and four arms, top left, bottom left,
 * top right, bottom right, with a `middle` across or open there); null for a loop or a parallel.
 */
function shapes(spec: Data, partOf: (entry: Entry) => Part): { elements: EditorElement[]; frames: { id: string; members: string[]; terminals: FrameTerminal[] }[] } | null {
  // Every frame: those of several parts, and those around one part alone.
  const frames = framesOf(spec);
  if (Array.isArray(spec.branches)) return ladder((spec.branches as unknown[]).map((branch) => runOf(listOf(branch), partOf, frames)));
  if (spec['two-loop']) {
    const t = spec['two-loop'] as Data;
    return ladder([t.left, t.middle, t.right].map((side) => runOf(listOf(side), partOf, frames)));
  }
  if (spec.bridge) {
    const b = spec.bridge as Data;
    const arms = ((b.arms ?? []) as unknown[]).map((arm) => runOf(listOf(arm), partOf, frames));
    if (arms.length !== 4) throw new Error('a bridge has four arms: top left, bottom left, top right, bottom right');
    const middle = b.middle ? runOf(listOf(b.middle), partOf, frames) : null;
    return bridge(runOf(listOf(b.source), partOf, frames), { topLeft: arms[0], bottomLeft: arms[1], topRight: arms[2], bottomRight: arms[3] }, middle);
  }
  return null;
}
