import { idealPaths, terminals, type EditorElement } from '@quantus/circuit/model';
import { pointKey } from '@quantus/schematic/geometry';
import { joinPoints } from '@quantus/schematic/nets';

/**
 * A16: a resistor network reduced step by step, as seen from a source: two resistances in series
 * or in parallel merged into one, three in a star turned into a delta or back, until one is left
 * between the source's terminals. Each step is checked against the network as it stands.
 */

/** A resistance of the network as it stands: a resistor of the circuit, or one made by a step. */
export interface Resistance {
  id: string;
  /** LaTeX: `R_{1}`, `R_{123}`, `R_{\Delta 1}`. */
  symbol: string;
  /** The resistors of the circuit it stands for. */
  parts: string[];
  /** Made by a star–delta conversion, or from one: its symbol is no longer its parts'. */
  derived?: boolean;
  /** Its two nodes. */
  a: number;
  b: number;
}

export type StepKind = 'series' | 'parallel' | 'starToDelta' | 'deltaToStar';

/** A step as the learner took it: what was merged, by the ids of the resistances. */
export interface Step {
  kind: StepKind;
  members: string[];
}

/** The answer of A16: the steps taken so far. */
export interface Reduction {
  steps: Step[];
}

export interface Network {
  resistances: Resistance[];
  /** The nodes of the source's terminals. */
  ports: [number, number];
  /** The next node number free, for the centre of a new star. */
  next: number;
}

/** Why a step cannot be taken. */
export type StepError = 'count' | 'notSeries' | 'notParallel' | 'notStar' | 'notDelta';

const indexOf = (id: string) => /^[A-Za-z]+(\d+)$/.exec(id)?.[1] ?? id;

/** `R_{1}`, or for several parts `R_{12}`: their numbers in order. */
export function symbolOf(parts: string[]): string {
  const numbers = parts.map(indexOf).sort((x, y) => Number(x) - Number(y) || x.localeCompare(y));
  const joined = numbers.every((n) => /^\d$/.test(n)) ? numbers.join('') : numbers.join(',');
  return `R_{${joined}}`;
}

/** The resistors of `elements` between their nodes, seen from the source `source`. */
export function networkOf(elements: EditorElement[], source: string): Network {
  // Ideal wires join what they run from, to and through into one node.
  const points = elements.flatMap((e) => Object.values(terminals(e)));
  const paths = idealPaths(elements);
  const root = joinPoints(points, paths, paths);
  const numbers = new Map<string, number>();
  const nodeOf = (element: EditorElement, pin: 'a' | 'b') => {
    const key = root(pointKey(terminals(element)[pin]!));
    if (!numbers.has(key)) numbers.set(key, numbers.size);
    return numbers.get(key)!;
  };
  const feed = elements.find((e) => e.id === source)!;
  const ports: [number, number] = [nodeOf(feed, 'a'), nodeOf(feed, 'b')];
  const resistances = elements
    .filter((e) => e.kind === 'resistor')
    .map((e) => ({ id: e.id, symbol: `R_{${indexOf(e.id)}}`, parts: [e.id], a: nodeOf(e, 'a'), b: nodeOf(e, 'b') }));
  return { resistances, ports, next: numbers.size };
}

const ends = (r: Resistance) => [r.a, r.b];
const degree = (network: Network, node: number) => network.resistances.filter((r) => r.a === node || r.b === node).length;
const isPort = (network: Network, node: number) => network.ports.includes(node);

/** The network after `step`, or why the step does not hold. `n` numbers what it makes. */
export function take(network: Network, step: Step, n: number): Network | StepError {
  const chosen = step.members.map((id) => network.resistances.find((r) => r.id === id));
  if (chosen.some((r) => !r) || new Set(step.members).size !== step.members.length) return 'count';
  const members = chosen as Resistance[];
  const rest = network.resistances.filter((r) => !step.members.includes(r.id));
  const parts = [...new Set(members.flatMap((r) => r.parts))];
  const derived = members.some((r) => r.derived);
  // A merge is named by its parts, `R_{123}`; one of a converted network by its step.
  const merged = (letter: string, a: number, b: number): Resistance =>
    derived ? { id: `${letter}${n}`, symbol: `R_{\\mathrm{e}${n}}`, parts, a, b, derived } : { id: `${letter}${n}`, symbol: symbolOf(parts), parts, a, b };
  switch (step.kind) {
    case 'series': {
      if (members.length !== 2) return 'count';
      const [p, q] = members;
      // The node they share carries nothing else, and no source.
      const shared = ends(p).find((node) => ends(q).includes(node) && !isPort(network, node) && degree(network, node) === 2);
      if (shared === undefined || p.a === p.b || q.a === q.b) return 'notSeries';
      const a = p.a === shared ? p.b : p.a;
      const b = q.a === shared ? q.b : q.a;
      return { ...network, resistances: [...rest, merged('S', a, b)] };
    }
    case 'parallel': {
      if (members.length < 2) return 'count';
      const [p] = members;
      const same = (r: Resistance) => (r.a === p.a && r.b === p.b) || (r.a === p.b && r.b === p.a);
      if (!members.every(same)) return 'notParallel';
      return { ...network, resistances: [...rest, merged('P', p.a, p.b)] };
    }
    case 'starToDelta': {
      if (members.length !== 3) return 'count';
      // One centre all three share, that nothing else touches.
      const centre = ends(members[0]).find((node) => members.every((r) => ends(r).includes(node)));
      if (centre === undefined || isPort(network, centre) || degree(network, centre) !== 3) return 'notStar';
      const outer = members.map((r) => (r.a === centre ? r.b : r.a));
      if (new Set(outer).size !== 3) return 'notStar';
      const made = [0, 1, 2].map((k) => ({ id: `D${n}.${k + 1}`, symbol: `R_{\\Delta ${n}${k + 1}}`, parts, a: outer[k], b: outer[(k + 1) % 3], derived: true }));
      return { ...network, resistances: [...rest, ...made] };
    }
    case 'deltaToStar': {
      if (members.length !== 3) return 'count';
      const corners = [...new Set(members.flatMap(ends))];
      const triangle = corners.length === 3 && members.every((r) => r.a !== r.b) && new Set(members.map((r) => [r.a, r.b].sort().join())).size === 3;
      if (!triangle) return 'notDelta';
      const centre = network.next;
      const made = corners.map((corner, k) => ({ id: `Y${n}.${k + 1}`, symbol: `R_{\\mathrm{Y} ${n}${k + 1}}`, parts, a: corner, b: centre, derived: true }));
      return { ...network, resistances: [...rest, ...made], next: centre + 1 };
    }
  }
}

/** The network after all steps, or the first step that does not hold. */
export function replay(start: Network, steps: Step[]): { network: Network; error: { step: number; error: StepError } | null } {
  let network = start;
  for (const [k, step] of steps.entries()) {
    const next = take(network, step, k + 1);
    if (typeof next === 'string') return { network, error: { step: k, error: next } };
    network = next;
  }
  return { network, error: null };
}

/** Reduced to one resistance between the source's terminals. */
export const isReduced = (network: Network) =>
  network.resistances.length === 1 && [network.resistances[0].a, network.resistances[0].b].sort().join() === [...network.ports].sort().join();

/** A step as LaTeX: `R_{12} = R_{1} + R_{2}`, `R_{12} = R_{1} \parallel R_{2}`, `R_{1}, R_{2}, R_{3} \to R_{\Delta 11}, …`. */
export function stepLatex(before: Network, after: Network, step: Step): string {
  const symbols = step.members.map((id) => before.resistances.find((r) => r.id === id)?.symbol ?? id);
  const made = after.resistances.filter((r) => !before.resistances.some((b) => b.id === r.id));
  switch (step.kind) {
    case 'series':
      return `${made[0].symbol} = ${symbols.join(' + ')}`;
    case 'parallel':
      return `${made[0].symbol} = ${symbols.join(' \\parallel ')}`;
    default:
      return `${symbols.join(', ')} \\;\\to\\; ${made.map((r) => r.symbol).join(', ')}`;
  }
}
