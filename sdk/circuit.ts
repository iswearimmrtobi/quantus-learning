import { ends, obstacles, terminals, type EditorElement } from '@quantus/circuit/model';
import type { FrameKit, FrameTerminal } from '@quantus/schematic/frames';
import { GRID, rotate, type Point } from '@quantus/schematic/geometry';
import type { Random } from '@sdk/random';
import { engine, ohms } from '@sdk/values';

/**
 * A two-terminal part of a generated circuit: its id, kind and values, placed by the layout.
 * `flipped` turns it round, its second terminal first: a source then pushes against the current,
 * as the fixed drop of an LED does.
 */
export type Part = Pick<EditorElement, 'id' | 'kind'> & Partial<Omit<EditorElement, 'id' | 'kind' | 'x' | 'y' | 'rotation'>> & { flipped?: boolean };

/** The id of the frame drawn around a piece of the circuit, and its terminals' names. */
export interface Framed {
  frame?: { id: string; terminals?: [string, string] };
}

/**
 * A circuit as the generator thinks of it: parts in series and in parallel. Laid out from its
 * first terminal to its second, so the current asked for runs that way.
 */
export type Net = ({ part: Part } | { series: Net[] } | { parallel: Net[] }) & Framed;

/** A frame the layout found: what it holds and where wires leave it. */
export interface LaidFrame {
  id: string;
  members: string[];
  terminals: FrameTerminal[];
}

export interface Circuit {
  elements: EditorElement[];
  frames: LaidFrame[];
}

/** Spacing, drawing units, on the grid of 20: room for a frame's margin and label between parts. */
export interface Spacing {
  /** The wire between two parts in series. */
  gap: number;
  /** Between two branches in parallel. */
  row: number;
  /** Between the two sides of a loop. */
  across: number;
}

const SPACING: Spacing = { gap: 60, row: 100, across: 200 };
/** A part's length: its terminals are four grid steps apart. */
const LENGTH = 80;

export const part = (p: Part, frame?: Framed['frame']): Net => ({ part: p, frame });
export const series = (nets: Net[], frame?: Framed['frame']): Net => ({ series: nets, frame });
export const parallel = (nets: Net[], frame?: Framed['frame']): Net => ({ parallel: nets, frame });

/** The resistance of a net of resistors, in ohms, from their `r` values as numbers. */
export function resistance(net: Net, value: (p: Part) => number): number {
  if ('part' in net) return value(net.part);
  if ('series' in net) return net.series.reduce((sum, n) => sum + resistance(n, value), 0);
  return 1 / net.parallel.reduce((sum, n) => sum + 1 / resistance(n, value), 0);
}

/** The parts of a net, in order. */
export const partsOf = (net: Net): Part[] => ('part' in net ? [net.part] : ('series' in net ? net.series : net.parallel).flatMap(partsOf));

/** A block laid out across: its terminals at (0, 0) and (w, 0), the rest below down to h. */
interface Block {
  elements: EditorElement[];
  frames: { id: string; members: string[]; ends: [Point, Point]; names?: [string, string] }[];
  w: number;
  h: number;
}

const moved = (block: Block, dx: number, dy: number): Block => {
  const shift = (p: Point) => ({ x: p.x + dx, y: p.y + dy });
  return {
    ...block,
    elements: block.elements.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy, ...(e.kind === 'wire' ? { x2: e.x2! + dx, y2: e.y2! + dy } : {}) })),
    frames: block.frames.map((f) => ({ ...f, ends: [shift(f.ends[0]), shift(f.ends[1])] })),
  };
};

/** Lays nets out with wires numbered W1, W2, … in the order they are drawn. */
class Layout {
  private wires = 0;
  constructor(private spacing: Spacing) {}

  wire(from: Point, to: Point): EditorElement {
    return { id: `W${++this.wires}`, kind: 'wire', x: from.x, y: from.y, x2: to.x, y2: to.y, rotation: 0 };
  }

  block(net: Net): Block {
    const block = 'part' in net ? this.part(net.part) : 'series' in net ? this.series(net.series) : this.parallel(net.parallel);
    if (!net.frame) return block;
    const frame = { id: net.frame.id, members: block.elements.map((e) => e.id), ends: [{ x: 0, y: 0 }, { x: block.w, y: 0 }] as [Point, Point], names: net.frame.terminals };
    return { ...block, frames: [...block.frames, frame] };
  }

  private part({ flipped, ...p }: Part): Block {
    return { elements: [{ ...p, x: LENGTH / 2, y: 0, rotation: flipped ? 2 : 0 } as EditorElement], frames: [], w: LENGTH, h: 0 };
  }

  private series(nets: Net[]): Block {
    const out: Block = { elements: [], frames: [], w: 0, h: 0 };
    nets.forEach((net, index) => {
      if (index > 0) {
        out.elements.push(this.wire({ x: out.w, y: 0 }, { x: out.w + this.spacing.gap, y: 0 }));
        out.w += this.spacing.gap;
      }
      const block = moved(this.block(net), out.w, 0);
      out.elements.push(...block.elements);
      out.frames.push(...block.frames);
      out.w += block.w;
      out.h = Math.max(out.h, block.h);
    });
    return out;
  }

  /** The branches one under another, between two rails a gap left and right of the widest. */
  private parallel(nets: Net[]): Block {
    const blocks = nets.map((net) => this.block(net));
    const lead = this.spacing.gap;
    const w = Math.max(...blocks.map((b) => b.w)) + 2 * lead;
    const out: Block = { elements: [], frames: [], w, h: 0 };
    // The rails join each branch at its top line, where its terminals are.
    let top = 0;
    blocks.forEach((block, index) => {
      const y = index === 0 ? 0 : out.h + this.spacing.row;
      if (index > 0) out.elements.push(this.wire({ x: 0, y: top }, { x: 0, y }), this.wire({ x: w, y: top }, { x: w, y }));
      const placed = moved(block, lead, y);
      out.elements.push(this.wire({ x: 0, y }, { x: lead, y }), ...placed.elements, this.wire({ x: lead + block.w, y }, { x: w, y }));
      out.frames.push(...placed.frames);
      top = y;
      out.h = y + block.h;
    });
    return out;
  }
}

/** `p` turned by quarter turns about (0, 0), without a -0. */
const turnedPoint = (p: Point, quarters: number): Point => {
  const q = rotate(p, quarters);
  return { x: q.x + 0, y: q.y + 0 };
};

/** Elements turned by quarter turns about (0, 0), such as a standing piece laid across for a picture. */
export const turnedElements = (elements: EditorElement[], quarters: number) => turned({ elements, frames: [], w: 0, h: 0 }, quarters).elements;

/** A block turned by quarter turns about (0, 0), its parts with it. */
function turned(block: Block, quarters: number): { elements: EditorElement[]; frames: Block['frames'] } {
  const rotate = turnedPoint;
  return {
    elements: block.elements.map((e) => {
      const at = rotate({ x: e.x, y: e.y }, quarters);
      if (e.kind !== 'wire') return { ...e, ...at, rotation: (((e.rotation + quarters) % 4) + 4) % 4 };
      const to = rotate({ x: e.x2!, y: e.y2! }, quarters);
      return { ...e, ...at, x2: to.x, y2: to.y };
    }),
    frames: block.frames.map((f) => ({ ...f, ends: [rotate(f.ends[0], quarters), rotate(f.ends[1], quarters)] })),
  };
}

const pinOf = (element: EditorElement, point: Point): number | null => {
  const ends: Point[] =
    element.kind === 'wire'
      ? [
          { x: element.x, y: element.y },
          { x: element.x2!, y: element.y2! },
        ]
      : [rotate({ x: -LENGTH / 2, y: 0 }, element.rotation), rotate({ x: LENGTH / 2, y: 0 }, element.rotation)].map((p) => ({ x: element.x + p.x, y: element.y + p.y }));
  const index = ends.findIndex((p) => p.x === point.x && p.y === point.y);
  return index < 0 ? null : index;
};

/** A frame's terminals: the pins of its members at the two ends of its block. */
function framed(frame: Block['frames'][number], elements: EditorElement[]): LaidFrame {
  const members = elements.filter((e) => frame.members.includes(e.id));
  const terminals = frame.ends.flatMap((end, k): FrameTerminal[] => {
    for (const member of members) {
      const pin = pinOf(member, end);
      if (pin !== null) return [{ part: member.id, pin, ...(frame.names ? { name: frame.names[k] } : {}) }];
    }
    return [];
  });
  return { id: frame.id, members: frame.members, terminals };
}

/**
 * A closed loop: `left` standing on the left, its first terminal at the top; `right` standing on
 * the right, from the bottom up; wires across at the top and the bottom. A source goes left, its
 * plus terminal first, so the current runs clockwise.
 */
export function loop(left: Net, right: Net, spacing: Partial<Spacing> = {}): Circuit {
  const space = { ...SPACING, ...spacing };
  const layout = new Layout(space);
  const l = layout.block(left);
  const r = layout.block(right);
  // The left side turned down from (0, 0), lying to the left; the right side turned up, lying to the right.
  const leftSide = turned(l, 1);
  const rightSide = moved({ ...r, ...turned(r, 3) }, space.across, r.w);
  const height = Math.max(l.w, r.w);
  const elements = [...leftSide.elements, ...rightSide.elements];
  elements.push(layout.wire({ x: 0, y: 0 }, { x: space.across, y: 0 }));
  if (l.w < height) elements.push(layout.wire({ x: 0, y: l.w }, { x: 0, y: height }));
  if (r.w < height) elements.push(layout.wire({ x: space.across, y: r.w }, { x: space.across, y: height }));
  elements.push(layout.wire({ x: space.across, y: height }, { x: 0, y: height }));
  const frames = [...leftSide.frames, ...rightSide.frames].map((f) => framed(f, elements));
  return { elements, frames };
}

/** Resistors R1 … Rn of E12 values in `min`…`max` ohms. */
export const resistors = (random: Random, n: number, pick: (random: Random) => number, first = 1): Part[] =>
  Array.from({ length: n }, (_, k) => ({ id: `R${first + k}`, kind: 'resistor' as const, r: engine(ohms(pick(random))) }));

/**
 * A network of the parts given, of the shape asked: all in series, all in parallel, or mixed, where
 * the parts are split at random into groups in series of groups in parallel, at most three deep.
 */
export function network(random: Random, parts: Part[], shape: 'series' | 'parallel' | 'mixed'): Net {
  if (parts.length === 1) return part(parts[0]);
  if (shape === 'series') return series(parts.map((p) => part(p)));
  if (shape === 'parallel') return parallel(parts.map((p) => part(p)));
  const mixed = (list: Part[], across: boolean, depth: number): Net => {
    if (list.length === 1) return part(list[0]);
    if (depth >= 2) return across ? series(list.map((p) => part(p))) : parallel(list.map((p) => part(p)));
    // Two or three groups; at the top, fewer groups than parts, so that one is a group in parallel.
    const most = depth === 0 ? list.length - 1 : list.length;
    const groups = Math.max(2, Math.min(most, random.int(2, 3)));
    const cuts = random.shuffle(Array.from({ length: list.length - 1 }, (_, k) => k + 1)).slice(0, groups - 1).sort((a, b) => a - b);
    const bounds = [0, ...cuts, list.length];
    const pieces = bounds.slice(1).map((end, k) => list.slice(bounds[k], end));
    const nets = pieces.map((piece) => mixed(piece, !across, depth + 1));
    return across ? series(nets) : parallel(nets);
  };
  return mixed(parts, true, 0);
}

/**
 * Branches standing side by side between a top and a bottom rail, each laid from the top down
 * (a source's plus terminal first is at the top), `across` apart: the circuit of Kirchhoff's rules,
 * with a junction where each inner branch meets a rail.
 */
export function ladder(branches: Net[], spacing: Partial<Spacing> = {}): Circuit {
  const space = { ...SPACING, ...spacing };
  const layout = new Layout(space);
  const blocks = branches.map((net) => layout.block(net));
  const height = Math.max(...blocks.map((b) => b.w));
  const elements: EditorElement[] = [];
  const frames: Block['frames'] = [];
  blocks.forEach((block, k) => {
    const x = k * space.across;
    const standing = turned(block, 1);
    elements.push(...standing.elements.map((e) => ({ ...e, x: e.x + x, ...(e.kind === 'wire' ? { x2: e.x2! + x } : {}) })));
    frames.push(...standing.frames.map((f) => ({ ...f, ends: f.ends.map((p) => ({ x: p.x + x, y: p.y })) as [Point, Point] })));
    if (block.w < height) elements.push(layout.wire({ x, y: block.w }, { x, y: height }));
  });
  for (let k = 1; k < blocks.length; k++) {
    elements.push(layout.wire({ x: (k - 1) * space.across, y: 0 }, { x: k * space.across, y: 0 }));
    elements.push(layout.wire({ x: (k - 1) * space.across, y: height }, { x: k * space.across, y: height }));
  }
  return { elements, frames: frames.map((f) => framed(f, elements)) };
}

/** The arms of a bridge: top left, bottom left, top right, bottom right, each laid from the top down. */
export interface Arms {
  topLeft: Net;
  bottomLeft: Net;
  topRight: Net;
  bottomRight: Net;
}

/**
 * A bridge fed by `feed` standing on the left (plus at the top): two arms side by side between a
 * top and a bottom rail, each split at its middle node, and `middle` lying across between the two
 * middle nodes, or nothing there. `mids` are the middle nodes, left and right, for a voltage
 * between them.
 */
export function bridge(feed: Net, arms: Arms, middle: Net | null, spacing: Partial<Spacing> = {}): Circuit & { mids: [Point, Point] } {
  const space = { ...SPACING, ...spacing };
  const layout = new Layout(space);
  const [f, tl, bl, tr, br] = [feed, arms.topLeft, arms.bottomLeft, arms.topRight, arms.bottomRight].map((net) => layout.block(net));
  const m = layout.block(middle ?? series([]));
  const mid = Math.max(tl.w, tr.w) + 2 * GRID;
  const low = mid + 2 * GRID;
  const height = Math.max(low + Math.max(bl.w, br.w), f.w);
  const left = space.across;
  const right = middle ? left + m.w + 2 * space.gap : left + space.across;
  const elements: EditorElement[] = [];
  const frames: Block['frames'] = [];
  /** A block standing at `x` from `y` down, with a wire on to `to` below it. */
  const stand = (block: Block, x: number, y: number, to: number) => {
    const standing = moved({ ...block, ...turned(block, 1) }, x, y);
    elements.push(...standing.elements);
    frames.push(...standing.frames);
    if (y + block.w < to) elements.push(layout.wire({ x, y: y + block.w }, { x, y: to }));
  };
  stand(f, 0, 0, height);
  for (const [x, top, bottom] of [
    [left, tl, bl],
    [right, tr, br],
  ] as const) {
    stand(top, x, 0, mid);
    elements.push(layout.wire({ x, y: mid }, { x, y: low }));
    stand(bottom, x, low, height);
  }
  if (middle) {
    const placed = moved(m, left + space.gap, mid);
    elements.push(layout.wire({ x: left, y: mid }, { x: left + space.gap, y: mid }), ...placed.elements, layout.wire({ x: left + space.gap + m.w, y: mid }, { x: right, y: mid }));
    frames.push(...placed.frames);
  }
  for (const y of [0, height]) elements.push(layout.wire({ x: 0, y }, { x: left, y }), layout.wire({ x: left, y }, { x: right, y }));
  const mids: [Point, Point] = [
    { x: left, y: mid },
    { x: right, y: mid },
  ];
  return { elements, frames: frames.map((frame) => framed(frame, elements)), mids };
}

/** A part replaced by an ideal wire between its terminals. */
export function bridged(element: EditorElement): Partial<EditorElement> {
  const { a, b } = terminals(element);
  return { kind: 'wire', r: undefined, x: a!.x, y: a!.y, x2: b!.x, y2: b!.y, rotation: 0 };
}

/**
 * What laying out a frame needs to know of the circuit's parts: where they connect and the room
 * they take, as the Quantus editor's circuit kit has it, without its pictures (no React in a pack).
 */
export const FRAME_KIT: FrameKit<EditorElement> = { pins: ends, obstacles: (element) => obstacles([element]) };

/** A wire where `element` stands, from its first terminal to its second, under the id given. */
export function wireFor(element: EditorElement, id: string): EditorElement {
  const { a, b } = terminals(element);
  return { id, kind: 'wire', x: a!.x, y: a!.y, x2: b!.x, y2: b!.y, rotation: 0 };
}
