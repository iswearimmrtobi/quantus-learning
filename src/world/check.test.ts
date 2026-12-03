import { describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../subjects';
import { problems } from './check';
import { fakeWorld } from './fake';
import { WORLD_STYLES } from './scene';
import { worldInput } from './seed';
import { makeScene } from './styles';

const SEEDS = Array.from({ length: 20 }, (_, k) => `s${k}`);

describe.each(WORLD_STYLES)('the %s style keeps the map rules', (style) => {
  it('on the electrical lessons, without exception', () => {
    expect(problems(makeScene(style, worldInput(ELECTRICAL)))).toEqual([]);
  });

  // Made-up worlds can be knotted past what the placing untangles: a few may keep a problem.
  it.each([8, 20])('on most made-up worlds of %i topics', (topics) => {
    const bad = SEEDS.filter((seed) => problems(makeScene(style, fakeWorld({ seed, topics, exams: 2, milestones: 2 }))).length);
    expect(bad.length, bad.join(', ')).toBeLessThanOrEqual(SEEDS.length * 0.25);
  });
});
