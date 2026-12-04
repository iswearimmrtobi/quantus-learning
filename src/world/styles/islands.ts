import { Random } from '../../generate/random';
import { boxAround, chaikin, contoursOfGrid, distance, linePath, ringArea, smoothCurve, type Box, type Point } from '../geometry';
import { SPACING, START, type Walk, type World, type WorldShape } from '../layout';
import { fbm } from '../noise';
import { junctions, signOf } from '../junctions';
import { clearance, jitteredGrid, type IslandScene, type Prop } from '../scene';

export const ISLANDS_SHAPE: WorldShape = { spine: 'meander', regionGap: 2.4, wobble: 0.12 };

/** The heights the bands of the islands begin at: shallow water, the beach, grass, hills. */
const SHALLOW = 0.3;
export const COAST = 0.55;
const GRASS = 0.68;
const HILL = 1.05;
export const CELL = 14;
/** How deep a region's land sinks where another region's rises: the water kept between islands. */
const CHANNEL = 0.9;
/** How far a mountain keeps from the beach. */
const INLAND = 95;
/** Water this long or shorter on a walk gets a bridge; longer, a boat. */
const BRIDGE_MAX = 200;

interface Source extends Point {
  weight: number;
  sigma: number;
  region: number;
}

/**
 * The height of the land over `world`: a bump for each topic and exam, smaller ones along the walks
 * within a region, the highest region's counting less the next one's (so two regions never grow
 * into one island), roughened by noise; sampled on a grid over its box.
 */
export function islandHeights(world: World) {
  const roughness = fbm(new Random(`${world.seed}|coast`), 4);
  const regionCount = world.regions.length;
  const sigma = SPACING * 0.48;
  const sources: Source[] = [
    ...world.nodes.map((n) => ({ x: n.x, y: n.y, weight: 1, sigma, region: n.region })),
    ...world.exams.map((e) => ({ x: e.x, y: e.y, weight: 1, sigma: sigma * 0.9, region: e.region })),
  ];
  const regionOf = new Map(world.nodes.map((n) => [n.family, n.region]));
  for (const walk of world.walks) {
    const region = regionOf.get(walk.from);
    if (region === undefined || region !== regionOf.get(walk.to)) continue;
    walk.points.forEach((p, i) => i % 3 === 1 && sources.push({ ...p, weight: 0.6, sigma: SPACING * 0.3, region }));
  }
  const sums = new Float64Array(regionCount);
  const height = (x: number, y: number) => {
    sums.fill(0);
    for (const s of sources) {
      const dx = x - s.x;
      const dy = y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 9 * s.sigma * s.sigma) continue;
      sums[s.region] += s.weight * Math.exp(-d2 / (2 * s.sigma * s.sigma));
    }
    // The highest region's land, sunk where another region's rises too: a channel between them.
    let [best, second] = [0, 0];
    for (let r = 0; r < regionCount; r++) {
      if (sums[r] > best) [best, second] = [sums[r], best];
      else if (sums[r] > second) second = sums[r];
    }
    return best - CHANNEL * second + 0.3 * roughness(x / 220, y / 220);
  };

  const box: Box = boxAround([...world.nodes, ...world.exams, ...(world.start ? [world.start] : [])], SPACING * 1.9);
  const columns = Math.ceil(box.width / CELL) + 1;
  const rows = Math.ceil(box.height / CELL) + 1;
  const grid = new Float64Array(columns * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) grid[j * columns + i] = height(box.x + i * CELL, box.y + j * CELL);
  /** The height at `p`, between the grid's points. */
  const at = (p: Point) => {
    const i = Math.max(0, Math.min(columns - 2, (p.x - box.x) / CELL));
    const j = Math.max(0, Math.min(rows - 2, (p.y - box.y) / CELL));
    const [i0, j0] = [Math.floor(i), Math.floor(j)];
    const [u, v] = [i - i0, j - j0];
    const g = (a: number, b: number) => grid[(j0 + b) * columns + i0 + a];
    return g(0, 0) * (1 - u) * (1 - v) + g(1, 0) * u * (1 - v) + g(0, 1) * (1 - u) * v + g(1, 1) * u * v;
  };
  // How far each grid point is from the nearest water: a chamfer transform, forward then back.
  const dry = new Float64Array(columns * rows);
  for (let k = 0; k < dry.length; k++) dry[k] = grid[k] <= COAST ? 0 : Infinity;
  const diagonal = CELL * Math.SQRT2;
  const pass = (forward: boolean) => {
    const step = forward ? 1 : -1;
    for (let j = forward ? 0 : rows - 1; j >= 0 && j < rows; j += step)
      for (let i = forward ? 0 : columns - 1; i >= 0 && i < columns; i += step) {
        const k = j * columns + i;
        let best = dry[k];
        for (const [di, dj, w] of [[-step, 0, CELL], [0, -step, CELL], [-step, -step, diagonal], [step, -step, diagonal]]) {
          const [ni, nj] = [i + di, j + dj];
          if (ni >= 0 && nj >= 0 && ni < columns && nj < rows) best = Math.min(best, dry[nj * columns + ni] + w);
        }
        dry[k] = best;
      }
  };
  pass(true);
  pass(false);
  /** The distance from `p` to the nearest water (the nearest grid point's, less half a cell to be safe). */
  const shore = (p: Point) => {
    const i = Math.max(0, Math.min(columns - 1, Math.round((p.x - box.x) / CELL)));
    const j = Math.max(0, Math.min(rows - 1, Math.round((p.y - box.y) / CELL)));
    return dry[j * columns + i] - CELL * 0.71;
  };
  return { box, grid, columns, rows, at, shore };
}

/**
 * An archipelago: an island for each region, grown around its topics and the walks between them,
 * its coast roughened by noise; beaches, grass and hills as bands of the same height field.
 * Mountains and forests where the land is high or the noise says so, kept off the walks; bridges
 * and boats where a walk crosses water; a harbour where the world begins.
 */
export function islands(world: World): IslandScene {
  const { seed } = world;
  const forest = fbm(new Random(`${seed}|forest`), 3);
  const rocks = fbm(new Random(`${seed}|rocks`), 3);
  const { box, grid, columns, rows, at, shore } = islandHeights(world);
  const band = (level: number, smallest: number) =>
    contoursOfGrid(grid, columns, rows, box, CELL, level)
      .filter((ring) => Math.abs(ringArea(ring)) > smallest)
      .map((ring) => linePath(chaikin(ring, 2), true));

  // The harbour: from the first topic out the start's way to the coast; the pier into the water, a ship beyond.
  let harbour: IslandScene['harbour'] = null;
  let start: IslandScene['start'] = null;
  const walks: Walk[] = world.walks.filter((w) => w.from !== START);
  if (world.start) {
    const root = world.nodes.find((n) => n.family === world.start!.family)!;
    const { dir } = world.start;
    let coast: Point = root;
    for (let step = 0; step < 200 && at(coast) > COAST; step++) coast = { x: coast.x + dir.x * 4, y: coast.y + dir.y * 4 };
    const land = { x: coast.x - dir.x * 26, y: coast.y - dir.y * 26 };
    const end = { x: coast.x + dir.x * 40, y: coast.y + dir.y * 40 };
    harbour = {
      pier: linePath([land, end]),
      ship: { x: coast.x + dir.x * 82, y: coast.y + dir.y * 82, size: 1, angle: Math.atan2(dir.y, dir.x) },
    };
    start = { x: coast.x + dir.x * 12, y: coast.y + dir.y * 12, dir };
    const normal = { x: -dir.y, y: dir.x };
    const bend = new Random(`${seed}|harbour`).next() - 0.5;
    const middle = { x: (land.x + root.x) / 2 + normal.x * bend * 50, y: (land.y + root.y) / 2 + normal.y * bend * 50 };
    const { d, samples } = smoothCurve([start, land, middle, root]);
    walks.unshift({ from: START, to: root.family, points: samples, d });
  }

  // Crossings on purpose: a square with a signpost on land, a buoy (kind 1) at sea.
  const crossroads = junctions({ world, start, walks }).map((j) => ({ ...j, kind: at(j) < COAST ? 1 : 0 }));
  // Where a walk is in the water: short stretches bridged, long ones sailed.
  const bridges: string[] = [];
  const boats: Prop[] = [];
  for (const walk of walks) {
    if (walk.from === START) continue;
    let from = -1;
    walk.points.forEach((p, i) => {
      const wet = at(p) < COAST - 0.02;
      if (wet && from < 0) from = i;
      if ((!wet || i === walk.points.length - 1) && from >= 0) {
        const stretch = walk.points.slice(Math.max(0, from - 2), Math.min(walk.points.length, i + 2));
        const length = stretch.length * 8;
        if (length <= BRIDGE_MAX) bridges.push(linePath(stretch));
        else {
          // The middle, or the nearest point of the stretch clear of a buoy.
          const half = Math.floor(stretch.length / 2);
          const order = stretch.map((_, k) => k).sort((p, q) => Math.abs(p - half) - Math.abs(q - half));
          const spot = order.find((k) => crossroads.every((j) => distance(j, stretch[k]) > 50)) ?? half;
          const middle = stretch[spot];
          const next = stretch[spot + 1] ?? stretch[spot - 1] ?? middle;
          boats.push({ ...middle, size: 1, angle: Math.atan2(next.y - middle.y, next.x - middle.x) });
        }
        from = -1;
      }
    });
  }

  // Mountains on high land, forests where the noise says so, nothing on the walks or the places.
  const places = [...world.nodes, ...world.exams, ...(start ? [start] : [])];
  const near = clearance(walks, places);
  // A milestone's name on its island: near its middle, clear of the topics with their names, and of the walks.
  const clearOfPlaces = (p: Point, half: number) =>
    places.every((q) => Math.abs(p.x - q.x) > half + 80 || p.y - q.y > 78 || q.y - p.y > 46);
  const labels: IslandScene['labels'] = [];
  // On the island if there is room, else on the water beside it.
  const fits = [(e: Point) => at(e) > GRASS, (e: Point) => at(e) < SHALLOW - 0.05];
  for (const region of world.regions) {
    if (!region.group || !region.named) continue;
    const half = 70;
    find: for (const fit of fits)
      for (let k = 0; k < 160; k++) {
        const angle = k * 2.39996;
        const r = 20 + k * 4;
        const p = { x: region.centre.x + Math.cos(angle) * r, y: region.centre.y + Math.sin(angle) * r };
        const ends = [p, { x: p.x - half, y: p.y }, { x: p.x + half, y: p.y }];
        if (ends.every(fit) && clearOfPlaces(p, half) && ends.every((e) => near.walk(e) > 24) && labels.every((l) => distance(l, p) > 200)) {
          labels.push({ ...p, group: region.group });
          break find;
        }
      }
  }
  const offLabels = (p: Point) => labels.every((l) => Math.abs(p.x - l.x) > 86 || Math.abs(p.y - 8 - l.y) > 26);

  const scatter = new Random(`${seed}|scatter`);
  // Mountains stand inland: the sea farther from them, every way, than the coast must keep (and their foot is wide).
  const mountains: Prop[] = [];
  for (const p of jitteredGrid(box, 52, () => scatter.next())) {
    const h = at(p);
    const size = 0.75 + 0.6 * Math.min(1, Math.max(0, h - HILL)) + scatter.next() * 0.25;
    const kind = scatter.int(0, 2);
    if (h > HILL && rocks(p.x / 300, p.y / 300) > -0.05 && near.walk(p) > 40 && near.place(p) > 82 && offLabels(p) && shore(p) > INLAND + 30 * size)
      mountains.push({ ...p, size, kind });
  }
  const offCrossroads = (p: Point) => crossroads.every((j) => distance(j, p) > 24 && distance(signOf(j), p) > 20);
  const trees: Prop[] = [];
  for (const p of jitteredGrid(box, 22, () => scatter.next())) {
    if (at(p) < GRASS + 0.04 || forest(p.x / 180, p.y / 180) < 0.08) continue;
    if (near.walk(p) < 22 || near.place(p) < 66 || !offLabels(p) || !offCrossroads(p) || mountains.some((m) => distance(m, p) < 34 * m.size)) continue;
    trees.push({ ...p, size: 0.8 + scatter.next() * 0.45, kind: scatter.int(0, 2) });
  }
  // Drawn from the top down, so nearer ones stand in front.
  mountains.sort((a, b) => a.y - b.y);
  trees.sort((a, b) => a.y - b.y);
  const waves: Prop[] = jitteredGrid(box, 110, () => scatter.next())
    .filter((p) => at(p) < SHALLOW - 0.12)
    .map((p) => ({ ...p, size: 0.7 + scatter.next() * 0.6 }));

  return {
    style: 'islands',
    world,
    box,
    walks,
    start,
    junctions: crossroads,
    shallows: band(SHALLOW, 2000),
    sand: band(COAST, 900),
    grass: band(GRASS, 600),
    hills: band(HILL, 600),
    bridges,
    boats,
    mountains,
    trees,
    waves,
    harbour,
    labels,
    compass: { x: box.x + box.width - 90, y: box.y + 90, size: 1 },
  };
}

