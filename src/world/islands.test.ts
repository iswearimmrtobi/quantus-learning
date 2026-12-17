import { describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../../content/electrical/subject';
import { worldLayout } from './layout';
import { worldInput } from './seed';
import { COAST, islandHeights, islands, ISLANDS_SHAPE } from './styles/islands';

describe('islands', () => {
  const world = worldLayout(worldInput(ELECTRICAL), ISLANDS_SHAPE);

  it('draws the same islands for the same lessons', () => {
    expect(islands(world)).toEqual(islands(worldLayout(worldInput(ELECTRICAL), ISLANDS_SHAPE)));
  });

  it('puts every topic and exam on land, and the start at the coast with a harbour', () => {
    const { at } = islandHeights(world);
    for (const place of [...world.nodes, ...world.exams]) expect(at(place), 'id' in place ? place.id : place.family).toBeGreaterThan(COAST);
    const scene = islands(world);
    expect(scene.harbour).not.toBeNull();
    expect(Math.abs(at(scene.start!) - COAST)).toBeLessThan(0.25);
    expect(scene.walks[0].to).toBe('B0');
  });

  it('has coasts, things on the land, and a way over the water between the regions', () => {
    const scene = islands(world);
    expect(scene.sand.length).toBeGreaterThanOrEqual(world.regions.length - 1);
    expect(scene.trees.length).toBeGreaterThan(20);
    expect(scene.bridges.length + scene.boats.length).toBeGreaterThan(0);
    expect(scene.labels.map((l) => l.group).sort()).toEqual(['applications', 'basics', 'networks']);
  });

  it('is drawn quickly enough for a page', () => {
    const begun = performance.now();
    islands(worldLayout(worldInput(ELECTRICAL), ISLANDS_SHAPE));
    expect(performance.now() - begun).toBeLessThan(1500);
  });
});
