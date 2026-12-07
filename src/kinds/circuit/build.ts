import { api, ApiError, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { givenChanged } from '../../worksheet/answers';
import type { Check, Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { meets } from './solve';

/**
 * A15: the circuit built, solved by Quantus: right if it keeps the parts the task gave and meets
 * every requirement; else the part lost, why it has no solution, or the requirements not met.
 */
export async function checkBuild(wanted: Check<'build'>, built: EditorElement[]): Promise<Verdict> {
  const lost = givenChanged(wanted.start, built);
  if (lost) return { kind: 'given', part: lost };
  let solution: Kirchhoff;
  try {
    solution = await api.solveKirchhoff(toKirchhoffRequest(built));
  } catch (error) {
    return { kind: 'unsolved', reason: error instanceof ApiError ? error.message : String(error) };
  }
  if (solution.error) return { kind: 'unsolved', reason: solution.error };
  const unmet = [];
  for (const requirement of wanted.requirements) if (!(await meets(requirement, solution))) unmet.push(requirement.text);
  return unmet.length ? { kind: 'build', unmet } : { kind: 'right' };
}

/** A15: a circuit built in the full editor that meets the requirements. */
export const buildKind: StationKindDef<'build', EditorElement[]> = {
  type: 'build',
  code: 'A15',
  group: 'circuit',
  keepsDraft: true,
  empty: (wanted) => wanted.start,
  ready: (_, built) => Array.isArray(built) && built.length > 0,
  check: checkBuild,
  rightAnswer: (wanted) => wanted.example,
  rename: (wanted, to) => {
    const elements = (list: EditorElement[]) => list.map((e) => ({ ...e, id: to(e.id) }));
    return { ...wanted, start: elements(wanted.start), example: elements(wanted.example), requirements: wanted.requirements.map((r) => ({ ...r, part: to(r.part) })) };
  },
};
