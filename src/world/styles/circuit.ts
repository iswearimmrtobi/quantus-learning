import { Random } from '../../generate/random';
import { boxAround, distance, linePath, polylineCrossings, resample, type Point } from '../geometry';
import { CLEAR, START, type Walk, type World, type WorldShape } from '../layout';
import { junctions } from '../junctions';
import { clearance, jitteredGrid, type CircuitScene, type Prop } from '../scene';

export const CIRCUIT_SHAPE: WorldShape = { spine: 'meander', regionGap: 1.6, wobble: 0, octilinear: true };

/** The board's grid: everything sits on it, as on a real layout. */
const GRID = 20;
const snap = (p: Point): Point => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });

/** How many forms a trace can take. */
const FORMS = 5;

/**
 * A trace from `a` to `b` as a layout tool would draw it: straight and at 45°, the diagonal in
 * the middle (0), at the start (1), at the end (2), or a quarter of the way from either end (3, 4).
 */
function trace(a: Point, b: Point, form: number): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const straight = Math.max(Math.abs(dx), Math.abs(dy)) - diagonal;
  const along = Math.abs(dx) >= Math.abs(dy) ? { x: sx, y: 0 } : { x: 0, y: sy };
  const slant = { x: sx, y: sy };
  const go = (from: Point, dir: Point, n: number) => ({ x: from.x + dir.x * n, y: from.y + dir.y * n });
  if (form === 0 || form >= 3) {
    const p1 = go(a, along, straight * [0.5, 0, 0, 0.25, 0.75][form]);
    const p2 = go(p1, slant, diagonal);
    return [a, p1, p2, b];
  }
  if (form === 1) {
    const p1 = go(a, slant, diagonal);
    return [a, p1, b];
  }
  const p1 = go(a, along, straight);
  return [a, p1, b];
}

/**
 * A circuit board: the topics as chips on the grid, what builds on what as copper traces at 45°,
 * each region a large package outlined in silk screen, small parts and vias wherever there is
 * room, and a network port where the board begins.
 */
export function circuit(layout: World): CircuitScene {
  const { seed } = layout;
  const random = new Random(`${seed}|circuit`);
  const nodes = layout.nodes.map((n) => ({ ...n, ...snap(n) }));
  const exams = layout.exams.map((e) => ({ ...e, ...snap(e) }));
  const start = layout.start ? { ...layout.start, ...snap(layout.start) } : null;
  const regions = layout.regions.map((region, r) => {
    const members = nodes.filter((n) => n.region === r);
    return { ...region, centre: { x: members.reduce((s, n) => s + n.x, 0) / members.length, y: members.reduce((s, n) => s + n.y, 0) / members.length } };
  });
  const node = new Map(nodes.map((n) => [n.family, n]));
  const pointOf = (id: string): Point => (id === START ? start! : node.get(id)!);

  // Each trace in the first of its forms (a random one first) that crosses no trace before and
  // runs past no chip, else the form with the fewest such troubles.
  const spots: (Point & { id: string })[] = [...nodes.map((n) => ({ ...n, id: n.family })), ...exams, ...(start ? [{ ...start, id: START }] : [])];
  const walks: Walk[] = [];
  for (const w of layout.walks) {
    const [a, b] = [pointOf(w.from), pointOf(w.to)];
    const first = random.int(0, 2);
    // Its forms, then (should all of them meet trouble) by way of a point beside the middle.
    const length = distance(a, b) || 1;
    const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const shapes: Point[][] = Array.from({ length: FORMS }, (_, k) => trace(a, b, (first + k) % FORMS));
    for (const off of [40, -40, 80, -80, 120, -120]) {
      const via = snap({ x: (a.x + b.x) / 2 + normal.x * off, y: (a.y + b.y) / 2 + normal.y * off });
      for (const [f, g] of [[1, 2], [2, 1], [0, 0]]) shapes.push([...trace(a, via, f), ...trace(via, b, g).slice(1)]);
    }
    const made = shapes.map((corners) => {
      const points = resample(corners, 8);
      const crossings = walks.reduce((sum, v) => {
        const shared = [v.from, v.to].filter((id) => id === w.from || id === w.to).map((id) => pointOf(id));
        return sum + polylineCrossings(points, v.points, shared, 40).length;
      }, 0);
      const past = spots.filter((p) => p.id !== w.from && p.id !== w.to && points.some((q) => distance(p, q) < CLEAR)).length;
      return { corners, points, troubles: crossings + past };
    });
    // The first with the fewest troubles: the plain forms come first, so a detour only where it helps.
    const best = made.reduce((low, m) => (m.troubles < low.troubles ? m : low));
    walks.push({ from: w.from, to: w.to, points: best.points, d: linePath(best.corners) });
  }
  const world: World = { ...layout, nodes, exams, start, regions, walks };

  // A package around each milestone's chips, named like a part.
  const packages = regions.flatMap((region, r) => {
    const members = nodes.filter((n) => n.region === r);
    if (!region.group || members.length < 2) return [];
    const box = boxAround(members, 90);
    const pins: string[] = [];
    for (let x = box.x + 20; x < box.x + box.width - 10; x += 24) pins.push(`M${x},${box.y - 7}v10M${x},${box.y + box.height - 3}v10`);
    for (let y = box.y + 20; y < box.y + box.height - 10; y += 24) pins.push(`M${box.x - 7},${y}h10M${box.x + box.width - 3},${y}h10`);
    return [{ box, group: region.group, name: `U${r + 1}`, pins: pins.join('') }];
  });

  const places = [...nodes, ...exams, ...(start ? [start] : [])];
  const box = boxAround(places, 200);
  const near = clearance(walks, places);
  const scatter = new Random(`${seed}|scatter`);
  const insidePackage = (p: Point, margin: number) =>
    packages.some((k) => p.x > k.box.x - margin && p.x < k.box.x + k.box.width + margin && Math.abs(p.y - k.box.y) < margin + 4) ||
    packages.some((k) => p.y > k.box.y - margin && p.y < k.box.y + k.box.height + margin && (Math.abs(p.x - k.box.x) < margin + 4 || Math.abs(p.x - k.box.x - k.box.width) < margin + 4));

  // Small parts with their names in silk, and vias, where nothing else is.
  const parts: Prop[] = [];
  const silk: CircuitScene['silk'] = [];
  const counts = [0, 0, 0, 0];
  const prefix = ['R', 'C', 'Q', 'C'];
  for (const p of jitteredGrid(box, 64, () => scatter.next())) {
    const at = snap(p);
    if (!scatter.chance(0.3) || near.walk(at) < 26 || near.place(at) < 80 || insidePackage(at, 16)) continue;
    if (parts.some((q) => distance(q, at) < 44)) continue;
    const kind = scatter.int(0, 3);
    const angle = scatter.chance(0.5) ? 0 : Math.PI / 2;
    parts.push({ ...at, size: 1, kind, angle });
    counts[kind]++;
    silk.push({ x: at.x + (angle ? 14 : 0), y: at.y + (angle ? 4 : -14), text: `${prefix[kind]}${counts[kind] + kind * 10}`, size: 9 });
  }
  const vias: Prop[] = [];
  for (const p of jitteredGrid(box, 40, () => scatter.next())) {
    const at = snap(p);
    if (!scatter.chance(0.1) || near.walk(at) < 14 || near.place(at) < 64) continue;
    if (parts.some((q) => distance(q, at) < 30) || vias.some((q) => distance(q, at) < 20)) continue;
    vias.push({ ...at, size: 1 });
  }
  const holes: Prop[] = [
    { x: box.x + 30, y: box.y + 30, size: 1 },
    { x: box.x + box.width - 30, y: box.y + 30, size: 1 },
    { x: box.x + 30, y: box.y + box.height - 30, size: 1 },
    { x: box.x + box.width - 30, y: box.y + box.height - 30, size: 1 },
  ];
  const port: Prop | null = start ? { ...start, size: 1, angle: Math.atan2(start.dir.y, start.dir.x) } : null;

  const begin = start ? { x: start.x, y: start.y, dir: start.dir } : null;
  return {
    style: 'circuit',
    world,
    box: { x: box.x - 60, y: box.y - 60, width: box.width + 120, height: box.height + 120 },
    board: box,
    walks,
    start: begin,
    junctions: junctions({ world, start: begin, walks }),
    packages,
    parts,
    vias,
    holes,
    silk,
    port,
  };
}
