import { Random } from '../generate/random';
import { BUILDS_ON } from '../worksheet/families';
import { mapLayout } from '../worksheet/map';
import { boxAround, distance, lerp, smoothCurve, type Box, type Point } from './geometry';

/** The usual distance between two topics on the map, in world units. */
export const SPACING = 170;

/** What a world is made from: the subject's families in the catalogue's order, what builds on what, its milestones and exams. */
export interface WorldInput {
  families: string[];
  buildsOn?: Record<string, string[]>;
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
const ITERATIONS = 320;

/**
 * The world's layout: the families placed along a seeded spine by their depth in what builds on
 * what (rows and order from `mapLayout`), gathered into regions and pushed apart, then the walks
 * between them, the exams and the start. The same input always gives the same world.
 */
export function worldLayout(input: WorldInput, shape: WorldShape): World {
  const buildsOn = input.buildsOn ?? BUILDS_ON;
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

  // Settle: walks as springs, regions held together, everything pushed apart to its distance.
  const gap = SPACING * shape.regionGap;
  const minimum = (a: WorldNode, b: WorldNode) => (a.region === b.region ? SPACING : gap);
  const pushApart = () => {
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let d = distance(a, b);
        const want = minimum(a, b);
        if (d >= want) continue;
        let [dx, dy] = [b.x - a.x, b.y - a.y];
        if (d < 1e-6) [dx, dy, d] = [Math.cos(i + j), Math.sin(i + j), 1];
        const push = (want - d) / 2 / d;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
  };
  for (let it = 0; it < ITERATIONS; it++) {
    for (const [i, j] of edges) {
      const a = nodes[i];
      const b = nodes[j];
      const rest = a.region === b.region ? SPACING * 1.05 : gap * 1.05;
      const d = Math.max(1e-6, distance(a, b));
      const pull = ((d - rest) / d) * 0.08;
      a.x += (b.x - a.x) * pull;
      a.y += (b.y - a.y) * pull;
      b.x -= (b.x - a.x) * pull;
      b.y -= (b.y - a.y) * pull;
    }
    for (const region of regions.keys()) {
      const members = nodes.filter((n) => n.region === region);
      const centre = { x: members.reduce((s, n) => s + n.x, 0) / members.length, y: members.reduce((s, n) => s + n.y, 0) / members.length };
      for (const n of members) {
        n.x += (centre.x - n.x) * 0.03;
        n.y += (centre.y - n.y) * 0.03;
      }
    }
    nodes.forEach((n, i) => {
      n.x += (anchor[i].x - n.x) * 0.01;
      n.y += (anchor[i].y - n.y) * 0.01;
    });
    pushApart();
  }
  for (let it = 0; it < 20; it++) pushApart();
  for (const [r, region] of regions.entries()) {
    const members = nodes.filter((n) => n.region === r);
    region.centre = { x: members.reduce((s, n) => s + n.x, 0) / members.length, y: members.reduce((s, n) => s + n.y, 0) / members.length };
  }
  const nodeOf = new Map(nodes.map((n) => [n.family, n]));

  // The exams: near the middle of their families, on the first free place of a spiral out from there.
  const placed: Point[] = [...nodes];
  const exams: Landmark[] = input.exams.flatMap((exam) => {
    const own = exam.families.filter((f) => nodeOf.has(f)).map((f) => nodeOf.get(f)!);
    if (!own.length) return [];
    const middle = { x: own.reduce((s, n) => s + n.x, 0) / own.length, y: own.reduce((s, n) => s + n.y, 0) / own.length };
    const turn = random.next() * Math.PI * 2;
    let spot = middle;
    for (let k = 0; k < 400; k++) {
      const angle = turn + k * 2.39996;
      const radius = SPACING * (0.5 + 0.06 * k);
      const candidate = { x: middle.x + Math.cos(angle) * radius, y: middle.y + Math.sin(angle) * radius };
      if (placed.every((p) => distance(p, candidate) >= SPACING)) {
        spot = candidate;
        break;
      }
    }
    placed.push(spot);
    const nearest = own.reduce((best, n) => (distance(n, spot) < distance(best, spot) ? n : best));
    return [{ id: exam.id, families: exam.families, region: nearest.region, ...spot }];
  });

  // The start: before the first family that builds on none, out away from its region.
  const root = families.find((f) => !parents(f).length);
  let start: Start | null = null;
  if (root) {
    const node = nodeOf.get(root)!;
    const centre = regions[node.region].centre;
    let dir = { x: node.x - centre.x, y: node.y - centre.y };
    if (Math.hypot(dir.x, dir.y) < SPACING * 0.2) dir = { x: -Math.cos(spine[0].angle), y: -Math.sin(spine[0].angle) };
    const length = Math.hypot(dir.x, dir.y);
    dir = { x: dir.x / length, y: dir.y / length };
    start = { family: root, dir, x: node.x + dir.x * SPACING, y: node.y + dir.y * SPACING };
  }

  // The walks: from each family built on to each that builds on it, bent a little either way.
  const bend = new Random(`${seed}|walks`);
  const walk = (from: string, to: string, a: Point, b: Point): Walk => {
    const length = distance(a, b);
    const normal = { x: -(b.y - a.y) / (length || 1), y: (b.x - a.x) / (length || 1) };
    const side = (t: number) => {
      const p = lerp(a, b, t);
      const w = (bend.next() - 0.5) * 2 * shape.wobble * length;
      return { x: p.x + normal.x * w, y: p.y + normal.y * w };
    };
    const { d, samples } = smoothCurve([a, side(1 / 3), side(2 / 3), b]);
    return { from, to, points: samples, d };
  };
  const walks = base.edges.map(([from, to]) => walk(from, to, nodeOf.get(from)!, nodeOf.get(to)!));
  if (start) walks.unshift(walk(START, start.family, start, nodeOf.get(start.family)!));

  const box = boxAround([...nodes, ...exams, ...(start ? [start] : [])], SPACING);
  return { seed, nodes, regions, walks, exams, start, box };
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
