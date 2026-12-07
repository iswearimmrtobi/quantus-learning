import { checkComponent, rightComponent } from '../../worksheet/answers';
import { text } from '@sdk/text';
import type { StationKindDef } from '../registry';

/** A21: a component chosen that meets the requirement. */
export const componentKind: StationKindDef<'component', string> = {
  type: 'component',
  code: 'A21',
  group: 'core',
  empty: () => '',
  ready: (_, chosen) => typeof chosen === 'string' && chosen !== '',
  check: (wanted, chosen) => checkComponent(wanted, chosen),
  rightAnswer: (wanted) => rightComponent(wanted)?.id ?? null,
  solutionValue(wanted, _, __, language) {
    const right = rightComponent(wanted);
    return right ? text(right.label, language) : null;
  },
};
