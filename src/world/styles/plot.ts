import { Random } from '../../generate/random';
import { boxAround, distance, type Point } from '../geometry';
import type { World, WorldShape } from '../layout';
import { junctions } from '../junctions';
import { clearance, jitteredGrid, type PlotScene, type Prop } from '../scene';

export const PLOT_SHAPE: WorldShape = { spine: 'meander', regionGap: 1.6, wobble: 0.14 };

/** The graph paper's squares: small ones, and a bold line every `MAJOR`. */
export const MINOR = 20;
export const MAJOR = 100;

/** What is pencilled in the margins of the sheet. */
const FORMULAS = [
  'a² + b² = c²',
  'e^{iπ} + 1 = 0',
  'x^{2} − 1 = (x − 1)(x + 1)',
  '∫ f(x) dx',
  '∑ 1/n² = π²/6',
  '√2 ∉ ℚ',
  'π ≈ 3.14159',
  '∀ε > 0 ∃δ > 0',
  'sin²x + cos²x = 1',
  'f′(x) = 2x',
  'x = (−b ± √D) / 2a',
  'lim 1/n = 0',
  'A = πr²',
  'y = mx + b',
  '(a + b)² = a² + 2ab + b²',
  'n! = n · (n−1)!',
  'log(ab) = log a + log b',
];
/** How much room a formula's text takes per character, roughly. */
const CHAR = 8.5;
/** How many kinds of figure there are. */
const FIGURES = 5;

/** How near a formula or figure may come to a walk and to a place. */
export const PLOT_CLEAR = { walk: 28, place: 96 };

/**
 * A sheet of graph paper: the start as the origin of a coordinate system, the walks as graphs from
 * topic to topic, each milestone a set around its topics, and formulas and small figures pencilled
 * wherever there is room.
 */
export function plot(world: World): PlotScene {
  const { seed } = world;
  const walks = world.walks;
  const start = world.start ? { x: world.start.x, y: world.start.y, dir: world.start.dir } : null;
  const places = [...world.nodes, ...world.exams, ...(world.start ? [world.start] : [])];
  const paper = boxAround(places, 200);

  // The axes through the origin, out to the sheet's edges, ticks every bold line.
  const axes: PlotScene['axes'] = start && {
    origin: { x: start.x, y: start.y },
    x: [paper.x + 30, paper.x + paper.width - 30],
    y: [paper.y + 30, paper.y + paper.height - 30],
    ticksX: ticks(start.x, paper.x + 50, paper.x + paper.width - 50),
    ticksY: ticks(start.y, paper.y + 50, paper.y + paper.height - 50),
  };

  // A set around each milestone's topics: an ellipse a little wider than the box around them.
  const sets: PlotScene['sets'] = [];
  world.regions.forEach((region, r) => {
    const members = world.nodes.filter((n) => n.region === r);
    if (!region.group || members.length < 2) return;
    const box = boxAround(members, 56);
    sets.push({
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      rx: (box.width / 2) * 1.25,
      ry: (box.height / 2) * 1.25,
      group: region.group,
      name: `M${subscript(sets.length + 1)}`,
    });
  });
  // How far `p` is from every set's outline (in units, roughly), so nothing is written over one.
  const offSets = (p: Point, margin: number) =>
    sets.every((s) => {
      const k = Math.hypot((p.x - s.x) / s.rx, (p.y - s.y) / s.ry);
      return Math.abs(k - 1) * Math.min(s.rx, s.ry) > margin;
    });
  const offAxes = (p: Point, margin: number) => !axes || (Math.abs(p.x - axes.origin.x) > margin && Math.abs(p.y - axes.origin.y) > margin);

  const near = clearance(walks, places);
  const scatter = new Random(`${seed}|plot`);
  const texts = scatter.shuffle(FORMULAS);
  const formulas: PlotScene['formulas'] = [];
  for (const p of jitteredGrid(paper, 170, () => scatter.next())) {
    if (!scatter.chance(0.4) || formulas.length >= texts.length) continue;
    const text = texts[formulas.length];
    const half = (text.length * CHAR) / 2;
    const ends = [p, { x: p.x - half, y: p.y }, { x: p.x + half, y: p.y }, { x: p.x - half / 2, y: p.y }, { x: p.x + half / 2, y: p.y }];
    if (ends.some((e) => near.walk(e) < PLOT_CLEAR.walk || near.place(e) < PLOT_CLEAR.place || !offSets(e, 18) || !offAxes(e, 20))) continue;
    if (ends.some((e) => e.x < paper.x + 40 || e.x > paper.x + paper.width - 20)) continue;
    if (formulas.some((f) => Math.abs(f.y - p.y) < 40 && Math.abs(f.x - p.x) < half + (f.text.length * CHAR) / 2 + 30)) continue;
    formulas.push({ ...p, text, angle: (scatter.next() - 0.5) * 8 });
  }
  const figures: Prop[] = [];
  for (const p of jitteredGrid(paper, 130, () => scatter.next())) {
    if (!scatter.chance(0.3)) continue;
    // A figure is about 50 units across: its middle keeps that much more room.
    if (near.walk(p) < PLOT_CLEAR.walk + 26 || near.place(p) < PLOT_CLEAR.place + 26 || !offSets(p, 40) || !offAxes(p, 44)) continue;
    if (p.x < paper.x + 60 || p.x > paper.x + paper.width - 40 || p.y < paper.y + 40 || p.y > paper.y + paper.height - 40) continue;
    if (figures.some((f) => distance(f, p) < 110) || formulas.some((f) => Math.abs(f.y - p.y) < 50 && Math.abs(f.x - p.x) < (f.text.length * CHAR) / 2 + 40)) continue;
    figures.push({ ...p, size: 0.85 + scatter.next() * 0.3, kind: scatter.int(0, FIGURES - 1), angle: (scatter.next() - 0.5) * 0.6 });
  }

  return {
    style: 'plot',
    world,
    box: { x: paper.x - 60, y: paper.y - 60, width: paper.width + 120, height: paper.height + 120 },
    paper,
    walks,
    start,
    junctions: junctions({ world, start, walks }),
    axes,
    sets,
    formulas,
    figures,
  };
}

/** The ticks along an axis from `low` to `high`, every bold line away from the origin `at`, not at it. */
function ticks(at: number, low: number, high: number): number[] {
  const out: number[] = [];
  for (let v = at - MAJOR; v >= low; v -= MAJOR) out.push(v);
  for (let v = at + MAJOR; v <= high; v += MAJOR) out.push(v);
  return out;
}

/** `n` in subscript digits. */
function subscript(n: number): string {
  return String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
}
