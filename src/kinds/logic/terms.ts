import { failureOf, logic, logicTask, outputName, sceneOf } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { logicVerdict } from './common';

/** What can be wrong with one term, in the order it is told. */
const FAULTS = ['notTerm', 'notImplicant', 'notPrime', 'notEssential', 'duplicate'] as const;

/** The terms typed, the empty lines left out. */
const typed = (terms: string[]) => terms.map((t) => t.trim()).filter(Boolean);

/**
 * A32: terms listed, products of the DNF (sums of the KNF): implicants, all the prime implicants,
 * all the essential ones, or a cover of prime implicants. Each term is checked, then the set.
 */
export const termsKind: StationKindDef<'terms', string[]> = {
  type: 'terms',
  code: 'A32',
  group: 'logic',
  empty: () => [''],
  ready: (_, terms) => typed(terms).length > 0,
  async check(check, terms): Promise<Verdict> {
    const f = check.function;
    const list = typed(terms);
    let result;
    try {
      result = await logicTask(sceneOf(f), { kind: 'checkTerms', output: outputName(f), form: check.form, asked: check.asked, terms: list });
    } catch (failure) {
      return { kind: 'unreadable', reason: failureOf(failure) };
    }
    // The keys are the lines as the input has them, empty ones included.
    const lines = terms.flatMap((t, k) => (t.trim() ? [String(k)] : []));
    for (const fault of FAULTS) {
      const wrong = result.termChecks.flatMap((c, k) => (c.fault === fault ? [lines[k]] : []));
      if (wrong.length) return logicVerdict(wrong, `terms.${fault}${check.form === 'knf' ? '.knf' : ''}`, { n: wrong.map((k) => Number(k) + 1).join(', ') });
    }
    if (result.terms.length) return logicVerdict(['missing'], result.terms.length === 1 ? 'terms.missing.one' : 'terms.missing', { n: String(result.terms.length) });
    if (result.uncovered.length) return logicVerdict(['uncovered'], 'terms.uncovered', { rows: result.uncovered.join(', ') });
    return { kind: 'right' };
  },
  async rightAnswer(check) {
    const f = check.function;
    if (check.asked === 'primes' || check.asked === 'essentials') {
      const result = await logicTask(sceneOf(f), { kind: 'checkTerms', output: outputName(f), form: check.form, asked: check.asked, terms: [] });
      return result.terms.map((t) => t.latex);
    }
    // A cover, or implicants: the terms of the minimal form.
    const minimal = (await logic(sceneOf(f))).outputs[0]?.minimal;
    const form = check.form === 'dnf' ? minimal?.dnf[minimal.chosen] : minimal?.knf[minimal.chosenKnf];
    return form?.terms.map((t) => t.latex) ?? null;
  },
};
