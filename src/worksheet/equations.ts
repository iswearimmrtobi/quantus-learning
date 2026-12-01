import type { EquationCheck, EquationCheckRequest, Kirchhoff, LearnerResult } from '@quantus/api';
import type { EditorElement } from '@quantus/circuit/model';
import type { Drawing } from './drawing';
import type { Check, Verdict } from './model';

/**
 * A9: an equation typed by the learner, checked by the engine against the rules that hold in their
 * own arrows and loops. The quantities go by the names the figure shows: the currents by their
 * arrows (`I_{1}`), a part's voltage `U_{R1}` or, with Ohm's law, `R_{1} I_{1}`, a source's
 * voltage `U_{q1}`, and a voltage between two points by its name (`U_{AB}`).
 */

/** `R1` → `1`; an id that is not letters and a number stays as it is. */
const indexOf = (id: string) => /^[A-Za-z]+(\d+)$/.exec(id)?.[1] ?? id;

/** The branch a part is in, in the learner's current direction: its current and whether it runs from `a` to `b`. */
function currentThrough(learner: LearnerResult, id: string) {
  for (const branch of learner.branches) {
    const member = branch.members.find((m) => m.id === id && !m.internal);
    if (member) return { name: branch.current, forward: member.forward, value: branch.value };
  }
  return null;
}

/**
 * What each part's voltage stands for, in the learner's arrows: `U_{R1}` → `R_{1} I_{2}` (with a
 * minus where the voltage arrow points against the current's), `U_{V1}` → `U_{q1}` (a minus where
 * it points from `−` to `+`), `U_{1}` → `U_{q1}` as the engine's rules with Ohm's law write it; a
 * span by the part whose voltage it is.
 */
export function definitionsOf(learner: LearnerResult, drawing: Drawing, elements: EditorElement[], solution: Kirchhoff | null): Record<string, string> {
  const definitions: Record<string, string> = {};
  const ohms: { latex: string; value: number }[] = [];
  for (const element of elements) {
    const arrow = drawing.voltages.find((v) => v.id === element.id);
    if (element.kind === 'resistor') {
      const current = currentThrough(learner, element.id);
      if (!current) continue;
      const along = (arrow?.forward ?? current.forward) === current.forward;
      const latex = `${along ? '' : '-'}R_{${indexOf(element.id)}} ${current.name}`;
      definitions[`U_{${element.id}}`] = latex;
      const r = Number(solution?.elements.find((e) => e.id === element.id)?.resistance?.value);
      const i = Number(current.value?.value);
      if (Number.isFinite(r) && Number.isFinite(i)) ohms.push({ latex, value: (along ? 1 : -1) * r * i });
    } else if (element.kind === 'voltageSource') {
      const index = indexOf(element.id);
      definitions[`U_{${element.id}}`] = `${(arrow?.forward ?? true) ? '' : '-'}U_{q${index}}`;
      // The engine's rules with Ohm's law name it `U_{1}`.
      definitions[`U_{${index}}`] = `U_{q${index}}`;
    }
  }
  // A voltage between two points is the voltage of a resistor between them: the one of the same value.
  drawing.spans.forEach((span, k) => {
    const value = Number(learner.spans[k]?.value?.value);
    if (!Number.isFinite(value) || value === 0) return;
    const close = (x: number) => Math.abs(x - value) <= 1e-9 * Math.abs(value);
    const same = ohms.find((o) => close(o.value));
    const opposite = ohms.find((o) => close(-o.value));
    if (same) definitions[span.name] = same.latex;
    else if (opposite) definitions[span.name] = `-(${opposite.latex})`;
  });
  return definitions;
}

/** `a - b = 0` → `a - b`. */
const leftOf = (rule: string) => rule.replace(/=\s*0\s*$/, '').trim();

/**
 * The equations that hold for the rules asked: every junction rule (the dropped one too), every
 * loop rule of the learner's loops and the loops they make together.
 */
export function rulesOf(rules: ('junction' | 'loop')[], learner: LearnerResult): string[] {
  const expected: string[] = [];
  if (rules.includes('junction')) expected.push(...learner.junctions.filter((j) => j.terms.length).map((j) => j.latex));
  if (rules.includes('loop')) {
    const loops = learner.loops.filter((l) => !l.error && l.terms.length).map((l) => leftOf(l.latex));
    expected.push(...loops.map((l) => `${l} = 0`));
    for (let i = 0; i < loops.length; i++)
      for (let j = i + 1; j < loops.length; j++) expected.push(`\\left(${loops[i]}\\right) + \\left(${loops[j]}\\right) = 0`, `\\left(${loops[i]}\\right) - \\left(${loops[j]}\\right) = 0`);
  }
  return expected;
}

/** The request to check an equation against a station, or null while the learner's rules are not there yet. */
export function equationRequest(
  wanted: Check & { type: 'equation' },
  equation: string,
  learner: LearnerResult | null | undefined,
  drawing: Drawing | undefined,
  elements: EditorElement[],
  solution: Kirchhoff | null,
  /** The learner's names for quantities, as the figure's (`U_0` → `U_q`). */
  aliases: Record<string, string> = {},
): EquationCheckRequest | null {
  const fromRules = wanted.rules?.length ? (learner ? rulesOf(wanted.rules, learner) : null) : [];
  if (fromRules === null || (wanted.rules?.length && !fromRules.length)) return null;
  const definitions = learner && drawing ? definitionsOf(learner, drawing, elements, solution) : {};
  return { equation, expected: [...fromRules, ...(wanted.expected ?? [])], definitions: { ...aliases, ...definitions, ...wanted.definitions }, values: wanted.values };
}

/** The engine's answer as a verdict. */
export function equationVerdict(found: EquationCheck): Verdict {
  switch (found.verdict) {
    case 'right':
      return { kind: 'right' };
    case 'sign':
    case 'extra':
    case 'missing':
      return { kind: 'term', slip: found.verdict, term: found.term ?? '' };
    case 'unknownSymbols':
      return { kind: 'symbols', symbols: found.symbols };
    case 'noEquation':
      return { kind: 'noEquation' };
    default:
      return { kind: 'wrong' };
  }
}
