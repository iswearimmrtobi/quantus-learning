import { Random } from '@sdk/random';
import { mapLayout } from '../worksheet/map';
import { boxAround, distance, lerp, nearSegment, polylineCrossings, segmentDistance, segmentsCross, smoothCurve, type Box, type Point } from './geometry';

/** The usual distance between two topics on the map, in world units. */
export const SPACING = 170;

/** What a world is made from: the subject's families in the catalogue's order, what builds on what, its milestones and exams. */
export interface WorldInput {
  families: string[];
  buildsOn: Record<string, string[]>;
  /** Families that belong together (the milestones): each becomes a region of its own. */
  groups: { id: string; families: string[] }[];
  exams: { id: string; families: string[] }[];
  seed: string;
}

/** How a style wants its world laid out. */
export interface WorldShape {
  /** Along which line the depths follow each other: a winding one any way across, or one down the page. */
  spine: 'meander' | 'column';
  /** The distance kept between regions, in spacings (islands want water between them). */
  regionGap: number;
  /** How much a walk bends away from the straight line, as a part of its length. */
  wobble: number;
  /** Whether walks run best at multiples of 45° (traces on a board). */
  octilinear?: boolean;
}

/** A topic on the map: where it is, its depth in what builds on what, and its region. */
export interface WorldNode extends Point {
  family: string;
  row: number;
  region: number;
}

/** Families that belong together: a milestone's, or those grown from one family. */
export interface Region {
  /** The milestone it stands for, if any. */
  group?: string;
  /** Whether the milestone's name is written on it: on the biggest of the regions a milestone is cut into. */
  named?: boolean;
  families: string[];
  centre: Point;
}

/** A way between two places of the map: a family built on and one that builds on it, or the start and the first family. */
export interface Walk {
  from: string;
  to: string;
  /** The way, sampled about every 8 units from `from` to `to`. */
  points: Point[];
  d: string;
}

/** An exam: placed by the families it brings together. */
export interface Landmark extends Point {
  id: string;
  families: string[];
  region: number;
}

/** Where the world begins, before the first family: and the way out, away from the others. */
export interface Start extends Point {
  family: string;
  dir: Point;
}

/** The id of the start in walks. */
export const START = '@start';

export interface World {
  seed: string;
  nodes: WorldNode[];
  regions: Region[];
  walks: Walk[];
  exams: Landmark[];
  start: Start | null;
  /** Around everything placed, with a spacing to spare. */
  box: Box;
}

/** At most this many families to a region; a family that would make one bigger begins a new one, a bigger milestone is cut. */
export const REGION_MAX = 4;
/** How often the families are placed anew while lines still cross. */
const ATTEMPTS = 8;
/** How near a walk may come to a place it does not go to. */
export const CLEAR = SPACING * 0.45;
/** Two walks from or to the same place may meet this near it. */
const JOIN = 40;
/** How far apart two families may be to swap places while untangling: one far away would pull every line across the map. */
const SWAP_REACH = SPACING * 3;

/**
 * The world's layout: the families placed along a seeded spine by their depth in what builds on
 * what (rows and order from `mapLayout`), gathered into regions and pushed apart, then the walks
 * between them, the exams and the start. The same input always gives the same world.
 */
export function worldLayout(input: WorldInput, shape: WorldShape): World {
  const buildsOn = input.buildsOn;
  const { families, seed } = input;
  const random = new Random(`${seed}|layout`);
  const base = mapLayout(families, buildsOn);
  const known = new Set(families);
  const rowOf = new Map(base.nodes.map((n) => [n.family, n.row]));
  const parents = (family: string) => base.edges.filter(([, to]) => to === family).map(([from]) => from);

  // Regions: the milestones first, cut by depth into regions of at most REGION_MAX (a family with a
  // parent's where it has room), then each family with a parent's region that has room, else one of its own.
  const regionOf = new Map<string, number>();
  const regions: Region[] = [];
  const depthOrder = (list: string[]) => [...list].sort((a, b) => rowOf.get(a)! - rowOf.get(b)! || families.indexOf(a) - families.indexOf(b));
  for (const group of input.groups) {
    const members = depthOrder(group.families.filter((f) => known.has(f) && !regionOf.has(f)));
    if (!members.length) continue;
    const first = regions.length;
    for (const family of members) {
      const own = regions.slice(first).map((_, k) => first + k);
      const room = (r: number) => regions[r].families.length < REGION_MAX;
      const parent = parents(family).map((p) => regionOf.get(p)).find((r) => r !== undefined && r >= first && room(r));
      const target = parent ?? own.find(room);
      if (target === undefined) {
        regionOf.set(family, regions.length);
        regions.push({ group: group.id, families: [family], centre: { x: 0, y: 0 } });
      } else {
        regionOf.set(family, target);
        regions[target].families.push(family);
      }
    }
    const biggest = regions.slice(first).reduce((best, r) => (r.families.length > best.families.length ? r : best));
    biggest.named = true;
  }
  for (const family of depthOrder(families)) {
    if (regionOf.has(family)) continue;
    const room = parents(family)
      .map((p) => regionOf.get(p))
      .find((r) => r !== undefined && regions[r].families.length < REGION_MAX);
    if (room !== undefined) {
      regionOf.set(family, room);
      regions[room].families.push(family);
    } else {
      regionOf.set(family, regions.length);
      regions.push({ families: [family], centre: { x: 0, y: 0 } });
    }
  }

  // The spine: one point per row, each a step on from the last in a slowly turning direction.
  const meander = shape.spine === 'meander';
  const heading = meander ? (random.next() - 0.5) * 0.8 : Math.PI / 2;
  const swing = meander ? 0.55 + 0.4 * random.next() : 0.25;
  const pace = 0.6 + 0.5 * random.next();
  const phase = random.next() * Math.PI * 2;
  const spine: { at: Point; angle: number }[] = [];
  let at: Point = { x: 0, y: 0 };
  for (let row = 0; row < base.rows; row++) {
    const angle = heading + swing * Math.sin(row * pace + phase);
    spine.push({ at, angle });
    at = { x: at.x + Math.cos(angle) * SPACING * 1.15, y: at.y + Math.sin(angle) * SPACING * 1.15 };
  }
  const width = (row: number) => base.nodes.filter((n) => n.row === row).length;
  const nodes: WorldNode[] = base.nodes.map((n) => {
    const { at, angle } = spine[n.row];
    const across = (n.x - 0.5) * width(n.row) * SPACING;
    return {
      family: n.family,
      row: n.row,
      region: regionOf.get(n.family)!,
      x: at.x - Math.sin(angle) * across + (random.next() - 0.5) * SPACING * 0.35,
      y: at.y + Math.cos(angle) * across + (random.next() - 0.5) * SPACING * 0.35,
    };
  });
  const anchor = nodes.map((n) => ({ x: n.x, y: n.y }));
  const index = new Map(nodes.map((n, i) => [n.family, i]));
  const edges = base.edges.map(([a, b]) => [index.get(a)!, index.get(b)!] as const);

  // Place: family after family by depth, each on the best free spot near the spine and those it
  // builds on: where its walks cross none and run past no family, at its distance from the rest.
  const gap = SPACING * shape.regionGap;
  const minimum = (a: { region: number }, b: { region: number }) => (a.region === b.region ? SPACING : gap);
  // A few tries from different turns, the one with the fewest troubles left kept.
  let kept: { troubles: number; at: Point[] } | null = null;
  for (let attempt = 0; attempt < ATTEMPTS && kept?.troubles !== 0; attempt++) {
    nodes.forEach((n, i) => Object.assign(n, anchor[i]));
    place(nodes, anchor, edges, minimum, new Random(`${seed}|place|${attempt}`), 0.6 / (1 + (attempt % 4)), attempt > 0, shape.octilinear ?? false);
    const troubles = untangle(nodes, edges, minimum, new Random(`${seed}|untangle|${attempt}`));
    if (!kept || troubles < kept.troubles) kept = { troubles, at: nodes.map((n) => ({ x: n.x, y: n.y })) };
  }
  nodes.forEach((n, i) => Object.assign(n, kept!.at[i]));
  for (const [r, region] of regions.entries()) {
    const members = nodes.filter((n) => n.region === r);
    region.centre = { x: members.reduce((s, n) => s + n.x, 0) / members.length, y: members.reduce((s, n) => s + n.y, 0) / members.length };
  }
  const nodeOf = new Map(nodes.map((n) => [n.family, n]));

  // The start: before the first family that builds on none, out away from its region, turned
  // where its way would cross another or run past a family.
  const root = families.find((f) => !parents(f).length);
  let start: Start | null = null;
  if (root) {
    const node = nodeOf.get(root)!;
    const centre = regions[node.region].centre;
    let dir = { x: node.x - centre.x, y: node.y - centre.y };
    if (Math.hypot(dir.x, dir.y) < SPACING * 0.2) dir = { x: -Math.cos(spine[0].angle), y: -Math.sin(spine[0].angle) };
    const base = Math.atan2(dir.y, dir.x);
    const clear = (p: Point) =>
      nodes.every((n) => n === node || (distance(n, p) >= SPACING && segmentDistance(n, node, p) >= CLEAR)) &&
      edges.every(([a, b]) => segmentsCross(node, p, nodes[a], nodes[b]) === null || nodes[a] === node || nodes[b] === node) &&
      edges.every(([a, b]) => nodes[a] === node || nodes[b] === node || segmentDistance(p, nodes[a], nodes[b]) >= CLEAR);
    const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI];
    const ways = [1, 1.5, 2].flatMap((far) => turns.map((turn) => ({ turn, far })));
    const at = ({ turn, far }: { turn: number; far: number }) => ({ x: node.x + Math.cos(base + turn) * SPACING * far, y: node.y + Math.sin(base + turn) * SPACING * far });
    // The first clear way, else the one farthest from every other family.
    const room = (p: Point) => Math.min(...nodes.filter((n) => n !== node).map((n) => distance(n, p)));
    const way = ways.find((w) => clear(at(w))) ?? ways.reduce((best, w) => (room(at(w)) > room(at(best)) ? w : best));
    dir = { x: Math.cos(base + way.turn), y: Math.sin(base + way.turn) };
    start = { family: root, dir, ...at(way) };
  }

  // The walks: from each family built on to each that builds on it, bent a little either way, less
  // or the other way where the bend would cross a walk drawn before or run past a place.
  const bend = new Random(`${seed}|walks`);
  const drawn: Walk[] = [];
  const spots: (Point & { id: string })[] = [...nodes.map((n) => ({ x: n.x, y: n.y, id: n.family })), ...(start ? [{ x: start.x, y: start.y, id: START }] : [])];
  const walk = (from: string, to: string, a: Point, b: Point): Walk => {
    const length = distance(a, b);
    const normal = { x: -(b.y - a.y) / (length || 1), y: (b.x - a.x) / (length || 1) };
    const offsets = [bend.next(), bend.next()].map((r) => (r - 0.5) * 2 * shape.wobble * length);
    const curve = (scale: number) => {
      const side = (t: number, w: number) => {
        const p = lerp(a, b, t);
        return { x: p.x + normal.x * w * scale, y: p.y + normal.y * w * scale };
      };
      return smoothCurve([a, side(1 / 3, offsets[0]), side(2 / 3, offsets[1]), b]);
    };
    const good = (samples: Point[]) =>
      spots.every((s) => s.id === from || s.id === to || samples.every((p) => distance(p, s) >= CLEAR)) &&
      drawn.every((w) => {
        const shared = [w.from, w.to].filter((id) => id === from || id === to).map((id) => (id === from ? a : b));
        return polylineCrossings(samples, w.points, shared, JOIN).length === 0;
      });
    const { d, samples } = [1, -1, 0.5, -0.5, 0].map(curve).find((c) => good(c.samples)) ?? curve(0);
    const made = { from, to, points: samples, d };
    drawn.push(made);
    return made;
  };
  const startWalk = start ? walk(START, start.family, start, nodeOf.get(start.family)!) : null;
  const walks = base.edges.map(([from, to]) => walk(from, to, nodeOf.get(from)!, nodeOf.get(to)!));
  if (startWalk) walks.unshift(startWalk);

  // The exams: near the middle of their families, on the first place of a spiral out from there
  // clear of the places and the walks.
  const placed: Point[] = [...nodes, ...(start ? [start] : [])];
  const offWalks = (p: Point) => walks.every((w) => w.points.every((q) => distance(p, q) >= SPACING * 0.55));
  const exams: Landmark[] = input.exams.flatMap((exam) => {
    const own = exam.families.filter((f) => nodeOf.has(f)).map((f) => nodeOf.get(f)!);
    if (!own.length) return [];
    const middle = { x: own.reduce((s, n) => s + n.x, 0) / own.length, y: own.reduce((s, n) => s + n.y, 0) / own.length };
    const turn = random.next() * Math.PI * 2;
    let spot = middle;
    for (let k = 0; k < 600; k++) {
      const angle = turn + k * 2.39996;
      const radius = SPACING * (0.5 + 0.05 * k);
      const candidate = { x: middle.x + Math.cos(angle) * radius, y: middle.y + Math.sin(angle) * radius };
      if (placed.every((p) => distance(p, candidate) >= SPACING) && offWalks(candidate)) {
        spot = candidate;
        break;
      }
    }
    placed.push(spot);
    const nearest = own.reduce((best, n) => (distance(n, spot) < distance(best, spot) ? n : best));
    return [{ id: exam.id, families: exam.families, region: nearest.region, ...spot }];
  });

  const box = boxAround([...nodes, ...exams, ...(start ? [start] : [])], SPACING);
  return { seed, nodes, regions, walks, exams, start, box };
}

/** The least angle two walks leaving the same place keep between them, so they do not run together. */
const FORK = 0.5;

/** Whether the lines from `at` to `a` and to `b` leave it too close in angle. */
function narrow(at: Point, a: Point, b: Point): boolean {
  const turn = Math.abs(Math.atan2(a.y - at.y, a.x - at.x) - Math.atan2(b.y - at.y, b.x - at.x));
  return Math.min(turn, 2 * Math.PI - turn) < FORK;
}

/** The end of `e` that it shares with `f`, or -1. */
const sharedEnd = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) => (a === c || a === d ? a : b === c || b === d ? b : -1);

/**
 * Places the families one after the other in `nodes`' order of depth, each on the spot with the
 * lowest cost: a crossing of its lines with those placed, or a line running past a family, costs
 * most; then how far its lines are from their length, how far it is from its `anchor` on the spine
 * and from the others of its region. A spot nearer than `minimum` to one placed is not taken.
 */
function place(
  nodes: WorldNode[],
  anchor: Point[],
  edges: (readonly [number, number])[],
  minimum: (a: { region: number }, b: { region: number }) => number,
  random: Random,
  /** How much being away from its anchor costs. */
  pull: number,
  /** Whether the families of a row are placed in a random order, not the catalogue's. */
  shuffle: boolean,
  /** Whether lines at multiples of 45° are wanted. */
  octilinear: boolean,
) {
  const rank = nodes.map(() => (shuffle ? random.next() : 0));
  const order = nodes.map((_, i) => i).sort((a, b) => nodes[a].row - nodes[b].row || rank[a] - rank[b] || a - b);
  const placed: number[] = [];
  const lines: (readonly [number, number])[] = [];
  for (const i of order) {
    const n = nodes[i];
    const parents = edges.filter(([, to]) => to === i).map(([from]) => from).filter((k) => placed.includes(k));
    const mates = placed.filter((k) => nodes[k].region === n.region);
    // Those a later family builds on together with this one: it will need a way to both.
    const partners = edges
      .filter(([from]) => from === i)
      .flatMap(([, child]) => edges.filter(([from, to]) => to === child && from !== i).map(([from]) => from))
      .filter((k) => placed.includes(k));
    const centre = mates.length ? { x: mates.reduce((s, k) => s + nodes[k].x, 0) / mates.length, y: mates.reduce((s, k) => s + nodes[k].y, 0) / mates.length } : null;
    const turn = random.next() * Math.PI * 2;
    const candidates: Point[] = [anchor[i]];
    for (const radius of [0.5, 1]) for (let k = 0; k < 8; k++) candidates.push({ x: anchor[i].x + Math.cos(turn + (k * Math.PI) / 4) * radius * SPACING, y: anchor[i].y + Math.sin(turn + (k * Math.PI) / 4) * radius * SPACING });
    for (const c of new Set([...parents, ...mates, ...partners]))
      for (const factor of [1.05, 1.4, 1.8, 2.4])
        for (let k = 0; k < 20; k++) {
          const radius = minimum(n, nodes[c]) * factor;
          const angle = turn + (k * Math.PI) / 10;
          candidates.push({ x: nodes[c].x + Math.cos(angle) * radius, y: nodes[c].y + Math.sin(angle) * radius });
        }
    if (octilinear)
      for (const q of parents)
        for (const factor of [1.05, 1.4, 1.8])
          for (let k = 0; k < 8; k++) {
            const radius = minimum(n, nodes[q]) * factor;
            candidates.push({ x: nodes[q].x + Math.cos((k * Math.PI) / 4) * radius, y: nodes[q].y + Math.sin((k * Math.PI) / 4) * radius });
          }
    const cost = (p: Point) => {
      if (placed.some((k) => distance(p, nodes[k]) < minimum(n, nodes[k]))) return Infinity;
      let troubles = 0;
      for (const q of parents) {
        for (const [a, b] of lines) if (a !== q && b !== q && segmentsCross(p, nodes[q], nodes[a], nodes[b])) troubles++;
        for (const k of placed) if (k !== q && nearSegment(nodes[k], p, nodes[q], CLEAR)) troubles++;
      }
      for (const [a, b] of lines) if (nearSegment(p, nodes[a], nodes[b], CLEAR)) troubles++;
      for (const q of parents) {
        for (const [a, b] of lines) if (a === q || b === q) if (narrow(nodes[q], p, nodes[a === q ? b : a])) troubles++;
        for (const r of parents) if (r < q && narrow(p, nodes[q], nodes[r])) troubles++;
      }
      const stretch = parents.reduce((sum, q) => sum + ((distance(p, nodes[q]) - minimum(n, nodes[q]) * 1.05) / SPACING) ** 2, 0);
      const drift = (distance(p, anchor[i]) / SPACING) ** 2;
      const apart = centre ? (distance(p, centre) / SPACING) ** 2 : 0;
      const waiting = partners.reduce((sum, k) => sum + Math.max(0, distance(p, nodes[k]) / SPACING - 1.5) ** 2, 0);
      const askew = octilinear
        ? parents.reduce((sum, q) => {
            const angle = Math.atan2(p.y - nodes[q].y, p.x - nodes[q].x);
            const off = Math.abs(angle - Math.round(angle / (Math.PI / 4)) * (Math.PI / 4));
            return sum + off * off;
          }, 0)
        : 0;
      return troubles * 1000 + stretch * 3 + drift * pull + apart + waiting * 2 + askew * 12;
    };
    let best = candidates[0];
    let lowest = Infinity;
    for (const p of candidates) {
      const c = cost(p);
      if (c < lowest) [best, lowest] = [p, c];
    }
    if (lowest === Infinity)
      // Nowhere free near: the candidate farthest from all placed.
      best = candidates.reduce((far, p) => (Math.min(...placed.map((k) => distance(p, nodes[k]))) > Math.min(...placed.map((k) => distance(far, nodes[k]))) ? p : far));
    Object.assign(n, { x: best.x, y: best.y });
    placed.push(i);
    for (const q of parents) lines.push([q, i]);
    // Stuck: the few placed so far are still easy to move.
    if (lowest >= 1000) untangle(nodes, lines, minimum, random, placed);
  }
}

/**
 * Moves families until the straight lines between them cross as seldom as can be found and none
 * runs past another family: a family in trouble tries spots around it and swaps with the others,
 * and takes the one with the fewest troubles, as long as every distance (`minimum`) still holds
 * and it stays beside its region. Gives how many troubles are left.
 */
function untangle(
  nodes: WorldNode[],
  edges: (readonly [number, number])[],
  minimum: (a: WorldNode, b: WorldNode) => number,
  random: Random,
  active: number[] = nodes.map((_, i) => i),
): number {
  const incident = new Map(active.map((i) => [i, edges.filter(([a, b]) => a === i || b === i)]));
  const crossing = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) =>
    a !== c && a !== d && b !== c && b !== d && segmentsCross(nodes[a], nodes[b], nodes[c], nodes[d]) !== null;
  const near = (k: number, [a, b]: readonly [number, number]) => k !== a && k !== b && nearSegment(nodes[k], nodes[a], nodes[b], CLEAR);
  const fork = (e: readonly [number, number], f: readonly [number, number]) => {
    const at = sharedEnd(e, f);
    return at >= 0 && narrow(nodes[at], nodes[e[0] === at ? e[1] : e[0]], nodes[f[0] === at ? f[1] : f[0]]);
  };
  /**
   * The troubles node `i` is part of: its lines crossing others or forking too narrowly, running
   * past a node, or others running past it. Counted only up to `cap` where more would not matter.
   */
  const troubles = (i: number, cap = Infinity) => {
    let count = 0;
    for (const e of incident.get(i)!) {
      for (const f of edges) if (f !== e && (crossing(e, f) || fork(e, f))) count++;
      for (const k of active) if (near(k, e)) count++;
      if (count >= cap) return count;
    }
    for (const e of edges) if (near(i, e)) count++;
    return count;
  };
  const all = () => {
    let count = 0;
    const involved = new Set<number>();
    edges.forEach((e, n) => {
      for (const f of edges.slice(n + 1)) if (crossing(e, f) || fork(e, f)) (count++, [...e, ...f].forEach((k) => involved.add(k)));
      for (const k of active) if (near(k, e)) (count++, [k, ...e].forEach((j) => involved.add(j)));
    });
    return { count, involved };
  };
  // The regions stay as they are: each node's mates are found once.
  const matesOf = new Map(active.map((i) => [i, active.filter((k) => k !== i && nodes[k].region === nodes[i].region)]));
  const fits = (i: number) => {
    const n = nodes[i];
    const mates = matesOf.get(i)!;
    return active.every((k) => k === i || distance(nodes[k], n) >= minimum(nodes[k], n) * 0.97) && (!mates.length || mates.some((k) => distance(nodes[k], n) <= SPACING * 2.2));
  };
  let state = all();
  for (let round = 0; round < 30 && state.count; round++) {
    let moved = false;
    for (const i of random.shuffle([...state.involved])) {
      const n = nodes[i];
      const home = { x: n.x, y: n.y };
      const before = troubles(i);
      let best: { score: number; apply(): void } | null = null;
      // Spots around where it is and around those it is joined to.
      const turn = random.next() * Math.PI * 2;
      const spots: Point[] = [];
      for (const radius of [0.5, 1, 1.6, 2.4])
        for (let k = 0; k < 10; k++) spots.push({ x: home.x + Math.cos(turn + (k / 10) * Math.PI * 2) * radius * SPACING, y: home.y + Math.sin(turn + (k / 10) * Math.PI * 2) * radius * SPACING });
      for (const [a, b] of incident.get(i)!) {
        const other = nodes[a === i ? b : a];
        for (const factor of [1.05, 1.5])
          for (let k = 0; k < 16; k++) {
            const radius = minimum(n, other) * factor;
            spots.push({ x: other.x + Math.cos(turn + (k / 16) * Math.PI * 2) * radius, y: other.y + Math.sin(turn + (k / 16) * Math.PI * 2) * radius });
          }
      }
      // A spot is counted only if it keeps the distances, and only as far as it could still be the best.
      for (const spot of spots) {
        Object.assign(n, spot);
        if (!fits(i)) continue;
        const score = troubles(i, best ? best.score : before);
        if (score < before && (!best || score < best.score)) best = { score, apply: () => Object.assign(n, spot) };
      }
      Object.assign(n, home);
      for (const k of active) {
        if (k === i || distance(nodes[k], home) > SWAP_REACH) continue;
        const m = nodes[k];
        const there = { x: m.x, y: m.y };
        Object.assign(n, there);
        Object.assign(m, home);
        const swapped = fits(i) && fits(k);
        Object.assign(n, home);
        Object.assign(m, there);
        if (!swapped) continue;
        const sum = before + troubles(k);
        Object.assign(n, there);
        Object.assign(m, home);
        const score = troubles(i) + troubles(k);
        if (score < sum && (!best || score - sum + before < best.score))
          best = { score: score - sum + before, apply: () => (Object.assign(n, there), Object.assign(m, home)) };
        Object.assign(n, home);
        Object.assign(m, there);
      }
      if (!best) continue;
      const saved = active.map((k) => ({ x: nodes[k].x, y: nodes[k].y }));
      best.apply();
      const after = all();
      if (after.count < state.count) {
        state = after;
        moved = true;
        if (!state.count) return 0;
      } else active.forEach((k, j) => Object.assign(nodes[k], saved[j]));
    }
    if (!moved) break;
  }
  return state.count;
}

/**
 * The way from one place of the world to another along its walks, either way along each (the
 * fewest walks), as points; null if they are not joined.
 */
export function route(world: World, from: string, to: string): Point[] | null {
  if (from === to) return [];
  const back = new Map<string, { walk: Walk; forward: boolean; previous: string }>([[from, { walk: world.walks[0], forward: true, previous: '' }]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift()!;
    for (const walk of world.walks) {
      const forward = walk.from === here;
      if (!forward && walk.to !== here) continue;
      const there = forward ? walk.to : walk.from;
      if (back.has(there)) continue;
      back.set(there, { walk, forward, previous: here });
      if (there === to) {
        const legs: Point[][] = [];
        for (let at = to; at !== from; ) {
          const step = back.get(at)!;
          legs.unshift(step.forward ? step.walk.points : [...step.walk.points].reverse());
          at = step.previous;
        }
        return legs.flat();
      }
      queue.push(there);
    }
  }
  return null;
}
