import { describe, expect, it } from 'vitest';
import { DIGITAL_INTRO } from '../../content/digital-intro/subject';
import { ELECTRICAL } from '../../content/electrical/subject';
import { problems } from './check';
import { pagesOf, pageSubject } from './pages';
import { fakeWorld } from './fake';
import { WORLD_STYLES } from './scene';
import { worldInput } from './seed';
import { makeScene } from './styles/index';

const SEEDS = Array.from({ length: 20 }, (_, k) => `s${k}`);

describe.each(WORLD_STYLES)('the %s style keeps the map rules', (style) => {
  it('on the electrical lessons, without exception', () => {
    expect(problems(makeScene(style, worldInput(ELECTRICAL)))).toEqual([]);
  });

  it('on each page of the digital lessons', () => {
    pagesOf(DIGITAL_INTRO).forEach((_, page) => expect(problems(makeScene(style, worldInput(pageSubject(DIGITAL_INTRO, page)))), `page ${page + 1}`).toEqual([]));
  });

  // Made-up worlds can be knotted past what the placing untangles: a few may keep a problem.
  it.each([8, 20])('on most made-up worlds of %i topics', (topics) => {
    const bad = SEEDS.filter((seed) => problems(makeScene(style, fakeWorld({ seed, topics, exams: 2, milestones: 2 }))).length);
    expect(bad.length, bad.join(', ')).toBeLessThanOrEqual(SEEDS.length * 0.25);
  }, 30_000);
});

// Big worlds take a while: a few seeds, every style's scene made once.
describe('big made-up worlds (40 topics, 4 exams, 2 milestones)', () => {
  const big = SEEDS.slice(0, 6).map((seed) => fakeWorld({ seed, topics: 40, exams: 4, milestones: 2 }));
  it.each(['islands', 'trail'] as const)(
    'have in the %s style no mountain at the sea, and no crossing but at a junction',
    (style) => {
      const bad = big.flatMap((input) => problems(makeScene(style, input)).filter((p) => p.kind === 'mountain-at-coast' || p.kind === 'crossing'));
      expect(bad).toEqual([]);
    },
    30_000,
  );
});
