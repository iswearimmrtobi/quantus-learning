import { Random } from '../generate/random';
import { mapLayout } from '../worksheet/map';
import type { WorldInput } from './layout';

/** How far back a topic looks for those it builds on, and how often it builds on two (as in the catalogue). */
const RECENT = 4;
const TWO = 0.2;

/**
 * A world of made-up topics, for trying the map generator out (the Map lab, in debug mode): topics
 * T1 … Tn, each but the first built on one of the few just before it, now and then on two (as
 * lessons are), milestones of a few topics in a row and exams over two or three. The same options
 * always give the same world.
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
    const earlier = families.slice(Math.max(0, k + 1 - RECENT), k + 1);
    buildsOn[family] = random.shuffle(earlier).slice(0, Math.min(earlier.length, random.chance(TWO) ? 2 : 1));
  });
  // Milestones: runs of two to four topics one after the other (as a subject's are), none in two.
  const taken = new Set<string>();
  const groups: WorldInput['groups'] = [];
  for (let k = 0; k < milestones; k++)
    for (let attempt = 0; attempt < 30; attempt++) {
      const length = Math.min(families.length, random.int(2, 4));
      const run = families.slice(random.int(0, families.length - length)).slice(0, length);
      if (run.length < 2 || run.some((f) => taken.has(f))) continue;
      run.forEach((f) => taken.add(f));
      groups.push({ id: `m${groups.length + 1}`, families: run });
      break;
    }
  const examList = Array.from({ length: exams }, (_, k) => ({ id: `e${k + 1}`, families: random.shuffle(families).slice(0, Math.min(families.length, random.int(2, 3))) }));
  return { families, buildsOn, groups, exams: examList, seed: `map-lab|${seed}` };
}

/** The topics of `input` from the first rows of what builds on what down: the order they are done in. */
export const depthOrder = (input: WorldInput & { buildsOn: Record<string, string[]> }) => {
  const { nodes } = mapLayout(input.families, input.buildsOn);
  return [...nodes].sort((a, b) => a.row - b.row || input.families.indexOf(a.family) - input.families.indexOf(b.family)).map((n) => n.family);
};
