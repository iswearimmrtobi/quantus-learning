import { describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../subjects';
import { BUILDS_ON } from '../worksheet/families';
import { distance } from './geometry';
import { START } from './layout';
import { WORLD_STYLES } from './scene';
import { worldInput } from './seed';
import { makeScene } from './styles';

describe.each(WORLD_STYLES)('the %s style', (style) => {
  const input = worldInput(ELECTRICAL);
  const scene = makeScene(style, input);

  it('draws the same scene for the same lessons, another for others', () => {
    expect(makeScene(style, worldInput(ELECTRICAL))).toEqual(scene);
    const fewer = { ...ELECTRICAL, worksheets: ELECTRICAL.worksheets.slice(0, -1) };
    expect(makeScene(style, worldInput(fewer)).box).not.toEqual(scene.box);
  });

  it('has a way for every family built on, and one from the start to the first', () => {
    for (const family of input.families)
      for (const before of (BUILDS_ON[family] ?? []).filter((b) => input.families.includes(b))) {
        const walk = scene.walks.find((w) => w.from === before && w.to === family);
        expect(walk, `${before} → ${family}`).toBeDefined();
        const [from, to] = [scene.world.nodes.find((n) => n.family === before)!, scene.world.nodes.find((n) => n.family === family)!];
        expect(distance(walk!.points[0], from)).toBeLessThan(2);
        expect(distance(walk!.points[walk!.points.length - 1], to)).toBeLessThan(2);
      }
    expect(scene.walks.some((w) => w.from === START && w.to === 'B0')).toBe(true);
  });

  it('keeps everything inside its box, with no point that is not a number', () => {
    const { box } = scene;
    const inside = (p: { x: number; y: number }) => p.x >= box.x && p.y >= box.y && p.x <= box.x + box.width && p.y <= box.y + box.height;
    for (const n of [...scene.world.nodes, ...scene.world.exams]) expect(inside(n), JSON.stringify(n)).toBe(true);
    for (const w of scene.walks) for (const p of w.points) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    expect(JSON.stringify(scene)).not.toContain('NaN');
  });
});
