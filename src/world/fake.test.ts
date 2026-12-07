import { describe, expect, it } from 'vitest';
import { depthOrder, fakeWorld } from './fake';
import { WORLD_STYLES } from './scene';
import { makeScene } from './styles/index';

const options = { seed: 'abc', topics: 13, exams: 2, milestones: 2 };

it('draws the same world for the same options, another for another seed', () => {
  expect(fakeWorld(options)).toEqual(fakeWorld(options));
  expect(fakeWorld({ ...options, seed: 'xyz' }).buildsOn).not.toEqual(fakeWorld(options).buildsOn);
});

it('builds each topic only on topics before it, and gives what is asked', () => {
  for (const seed of ['1', '2', 'q7']) {
    const world = fakeWorld({ ...options, seed, topics: 30, exams: 4, milestones: 3 });
    expect(world.families).toHaveLength(30);
    for (const [family, before] of Object.entries(world.buildsOn)) {
      expect(before.length).toBeGreaterThan(0);
      for (const b of before) expect(world.families.indexOf(b)).toBeLessThan(world.families.indexOf(family));
    }
    expect(world.exams).toHaveLength(4);
    expect(world.groups).toHaveLength(3);
    const grouped = world.groups.flatMap((g) => g.families);
    expect(new Set(grouped).size).toBe(grouped.length);
    // Every topic comes after all it builds on.
    const order = depthOrder(world);
    for (const [family, before] of Object.entries(world.buildsOn)) for (const b of before) expect(order.indexOf(b)).toBeLessThan(order.indexOf(family));
  }
});

describe.each(WORLD_STYLES)('the %s style', (style) => {
  it.each([1, 2, 13, 40])('places every one of %i topics and every exam', (topics) => {
    for (const seed of ['1', '2', 'q7']) {
      const input = fakeWorld({ seed, topics, exams: 3, milestones: 4 });
      const scene = makeScene(style, input);
      expect(scene.world.nodes.map((n) => n.family).sort()).toEqual([...input.families].sort());
      expect(scene.world.exams).toHaveLength(3);
      expect(JSON.stringify(scene)).not.toContain('NaN');
    }
  }, 30_000);
});
