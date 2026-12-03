import { Random } from '../generate/random';
import { mapLayout } from '../worksheet/map';
import type { WorldInput } from './layout';

/**
 * A world of made-up topics, for trying the map generator out (the Map lab, in debug mode): topics
 * T1 … Tn, each but the first built on one or two before it, milestones of a few topics each and
 * exams over two or three. The same options always give the same world.
 */
export interface FakeOptions {
  seed: string;
  topics: number;
  exams: number;
  milestones: number;
}

/** The world input of `options`, with what builds on what written out. */
export function fakeWorld({ seed, topics, exams, milestones }: FakeOptions): WorldInput & { buildsOn: Record<string, string[]> } {
  const random = new Random(`map-lab|${seed}|topics`);
  const families = Array.from({ length: Math.max(1, topics) }, (_, k) => `T${k + 1}`);
  const buildsOn: Record<string, string[]> = {};
  families.slice(1).forEach((family, k) => {
    const earlier = families.slice(0, k + 1);
    buildsOn[family] = random.shuffle(earlier).slice(0, Math.min(earlier.length, random.int(1, 2)));
  });
  // Milestones take topics no other milestone has; they stop once none are left.
  const free = random.shuffle(families);
  const groups: WorldInput['groups'] = [];
  for (let k = 0; k < milestones && free.length >= 2; k++) groups.push({ id: `m${k + 1}`, families: free.splice(0, Math.min(free.length, random.int(2, 4))) });
  const examList = Array.from({ length: exams }, (_, k) => ({ id: `e${k + 1}`, families: random.shuffle(families).slice(0, Math.min(families.length, random.int(2, 3))) }));
  return { families, buildsOn, groups, exams: examList, seed: `map-lab|${seed}` };
}

/** The topics of `input` from the first rows of what builds on what down: the order they are done in. */
export const depthOrder = (input: WorldInput & { buildsOn: Record<string, string[]> }) => {
  const { nodes } = mapLayout(input.families, input.buildsOn);
  return [...nodes].sort((a, b) => a.row - b.row || input.families.indexOf(a.family) - input.families.indexOf(b.family)).map((n) => n.family);
};
