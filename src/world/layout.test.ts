import { describe, expect, it } from 'vitest';
import { Random } from '../generate/random';
import { ELECTRICAL } from '../subjects';
import { BUILDS_ON } from '../worksheet/families';
import { contours, distance, ringArea, smoothCurve } from './geometry';
import { route, SPACING, START, worldLayout, type WorldShape } from './layout';
import { fbm, valueNoise } from './noise';
import { worldInput, worldSeed } from './seed';

const SHAPES: WorldShape[] = [
  { spine: 'meander', regionGap: 1.9, wobble: 0.12 },
  { spine: 'column', regionGap: 1, wobble: 0.1 },
];

describe('noise', () => {
  it('is the same for the same seed and stays within −1…1', () => {
    const a = fbm(new Random('x'));
    const b = fbm(new Random('x'));
    const c = valueNoise(new Random('y'));
    for (let k = 0; k < 200; k++) {
      const [x, y] = [k * 0.37 - 20, k * 0.11 + 3];
      expect(a(x, y)).toBe(b(x, y));
      expect(Math.abs(a(x, y))).toBeLessThanOrEqual(1);
      expect(Math.abs(c(x, y))).toBeLessThanOrEqual(1);
    }
  });
});

describe('geometry', () => {
  it('outlines a round field as one closed ring of about its area', () => {
    const field = (x: number, y: number) => 1 - Math.hypot(x, y) / 100;
    const rings = contours(field, { x: -150, y: -150, width: 300, height: 300 }, 10, 0.5);
    expect(rings).toHaveLength(1);
    expect(Math.abs(ringArea(rings[0]))).toBeGreaterThan(Math.PI * 50 * 50 * 0.95);
    expect(Math.abs(ringArea(rings[0]))).toBeLessThan(Math.PI * 50 * 50 * 1.05);
  });

  it('samples a curve from its first point to its last', () => {
    const { samples } = smoothCurve([{ x: 0, y: 0 }, { x: 50, y: 20 }, { x: 100, y: 0 }]);
    expect(samples[0]).toEqual({ x: 0, y: 0 });
    expect(samples[samples.length - 1].x).toBeCloseTo(100);
  });
});

describe('worldLayout', () => {
  const input = worldInput(ELECTRICAL);

  it.each(SHAPES)('gives the same world for the same lessons ($spine)', (shape) => {
    expect(worldLayout(input, shape)).toEqual(worldLayout(worldInput(ELECTRICAL), shape));
  });

  it('gives another world once a lesson is added', () => {
    const more = { ...ELECTRICAL, worksheets: [...ELECTRICAL.worksheets, { ...ELECTRICAL.worksheets[0], family: 'B9', title: { en: 'Line loss', de: 'Leitung' } }] };
    expect(worldSeed(more)).not.toBe(worldSeed(ELECTRICAL));
    const a = worldLayout(input, SHAPES[0]);
    const b = worldLayout(worldInput(more), SHAPES[0]);
    expect(b.nodes.find((n) => n.family === 'B0')).not.toEqual(a.nodes.find((n) => n.family === 'B0'));
  });

  it.each(SHAPES)('places every family once, apart from each other, with a walk for each it builds on ($spine)', (shape) => {
    const world = worldLayout(input, shape);
    expect(world.nodes.map((n) => n.family).sort()).toEqual([...input.families].sort());
    for (const a of world.nodes) {
      expect(Number.isFinite(a.x) && Number.isFinite(a.y), a.family).toBe(true);
      for (const b of world.nodes) if (a !== b) expect(distance(a, b), `${a.family}–${b.family}`).toBeGreaterThan(SPACING * 0.9);
    }
    for (const family of input.families)
      for (const before of (BUILDS_ON[family] ?? []).filter((b) => input.families.includes(b)))
        expect(world.walks.some((w) => w.from === before && w.to === family), `${before} → ${family}`).toBe(true);
  });

  it('keeps the regions apart on islands, the milestones regions of their own', () => {
    const world = worldLayout(input, SHAPES[0]);
    for (const a of world.nodes) for (const b of world.nodes) if (a.region !== b.region) expect(distance(a, b)).toBeGreaterThan(SPACING * 1.9 * 0.9);
    const basics = world.regions.find((r) => r.group === 'basics')!;
    expect(basics.families).toEqual(expect.arrayContaining(['B0', 'B1', 'B4', 'B5']));
    for (const region of world.regions) expect(region.families.length).toBeLessThanOrEqual(6);
  });

  it('places the exams and the start apart from the families, the start before the first', () => {
    const world = worldLayout(input, SHAPES[0]);
    expect(world.exams.map((e) => e.id)).toEqual(ELECTRICAL.exams.map((e) => e.id));
    for (const exam of world.exams) for (const n of world.nodes) expect(distance(exam, n)).toBeGreaterThanOrEqual(SPACING * 0.99);
    expect(world.start?.family).toBe('B0');
    expect(world.walks[0].from).toBe(START);
  });

  it('finds the way between two families along the walks', () => {
    const world = worldLayout(input, SHAPES[0]);
    const way = route(world, 'B0', 'B10')!;
    const node = (f: string) => world.nodes.find((n) => n.family === f)!;
    expect(distance(way[0], node('B0'))).toBeLessThan(1);
    expect(distance(way[way.length - 1], node('B10'))).toBeLessThan(1);
    expect(route(world, START, 'B1')!.length).toBeGreaterThan(0);
  });
});
